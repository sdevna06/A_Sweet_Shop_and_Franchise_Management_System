import { useEffect, useMemo, useRef, useState } from "react";
import { useFetch } from "../../lib/hooks";
import { money } from "../../lib/format";
import { Chips, ConfirmModal, EmptyState, ErrorState, SearchBox, Stepper } from "../../components/ui";
import SweetArt from "../../components/SweetArt";
import Icon from "../../components/Icon";
import { useCustomer } from "./context";

const SORTS = {
  menu: { label: "Menu order", fn: () => 0 },
  low: { label: "Price: low to high", fn: (a, b) => a.price - b.price },
  high: { label: "Price: high to low", fn: (a, b) => b.price - a.price },
  name: { label: "Name A to Z", fn: (a, b) => a.sweet_name.localeCompare(b.sweet_name) },
};

export default function Shop() {
  const { me, franchises, store, storeId, setStore, cart, cartApi, qtyOf, count, total, openCart } = useCustomer();
  const inventory = useFetch(storeId ? `/franchises/${storeId}/inventory` : null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [sort, setSort] = useState("menu");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [pendingStore, setPendingStore] = useState(null);
  const searchRef = useRef(null);

  // Press "/" anywhere to jump to the search box
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement?.tagName || "")) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const items = useMemo(() => inventory.data || [], [inventory.data]);
  const categories = useMemo(() => {
    const counts = new Map();
    items.forEach((s) => counts.set(s.category_name, (counts.get(s.category_name) || 0) + 1));
    return [...counts.entries()];
  }, [items]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items
      .filter((s) => (cat === "all" || s.category_name === cat))
      .filter((s) => !availableOnly || s.quantity_available > 0)
      .filter((s) => !needle || `${s.sweet_name} ${s.category_name} ${s.description || ""}`.toLowerCase().includes(needle))
      .sort(SORTS[sort].fn);
  }, [items, q, cat, sort, availableOnly]);

  const changeStore = (id) => {
    const next = Number(id);
    if (next === storeId) return;
    if (count > 0 && cart.franchiseId !== next) setPendingStore(next);
    else setStore(next);
  };

  const add = (s, qty) => cartApi.setQty({
    sweet_id: s.sweet_id, sweet_name: s.sweet_name, price: s.price, category_name: s.category_name, max: s.quantity_available,
  }, storeId, qty);

  const firstName = me?.customer_name?.split(" ")[0];

  return (
    <>
      <section className="shop-hero">
        <div>
          <h1>{firstName ? `What are we craving, ${firstName}?` : "What are we craving?"}</h1>
          <p>Freshly made, picked up from your nearest branch. Every ₹10 you spend earns a reward point.</p>
        </div>
        <label className="store-picker">
          <span><Icon name="pin" size={16} /> Shopping from</span>
          <select value={storeId || ""} onChange={(e) => changeStore(e.target.value)} aria-label="Choose a branch">
            {franchises.map((f) => <option key={f.franchise_id} value={f.franchise_id}>{f.franchise_name}, {f.city}</option>)}
          </select>
          {store && <small>{store.sweets_in_stock} sweets in stock · {store.phone}</small>}
        </label>
      </section>

      <div className="shop-filters">
        <SearchBox value={q} onChange={setQ} placeholder="Search sweets (press / to focus)" inputRef={searchRef} />
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort sweets">
          {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <label className="check"><input type="checkbox" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} /> In stock only</label>
      </div>

      <Chips
        value={cat} onChange={setCat}
        options={[{ value: "all", label: "All", count: items.length }, ...categories.map(([name, n]) => ({ value: name, label: name, count: n }))]}
      />

      {inventory.error && <ErrorState message={inventory.error} onRetry={inventory.reload} />}
      {inventory.loading && (
        <div className="product-grid" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="product sk-card" />)}
        </div>
      )}

      {inventory.data && (visible.length === 0 ? (
        <EmptyState title="No sweets match" text="Try another word or category."
          action={<button className="btn small" onClick={() => { setQ(""); setCat("all"); setAvailableOnly(false); }}>Clear filters</button>} />
      ) : (
        <div className="product-grid">
          {visible.map((s) => {
            const qty = qtyOf(s.sweet_id);
            const out = s.quantity_available === 0;
            return (
              <article key={s.sweet_id} className={"product" + (out ? " out" : "")}>
                <div className="product-art">
                  <SweetArt category={s.category_name} id={s.sweet_id} size={96} />
                  {out && <span className="ribbon bad">Sold out</span>}
                  {!out && s.quantity_available <= 15 && <span className="ribbon warn">Only {s.quantity_available} left</span>}
                </div>
                <div className="product-body">
                  <span className="product-cat">{s.category_name}</span>
                  <h3>{s.sweet_name}</h3>
                  <p className="clamp-2">{s.description}</p>
                </div>
                <div className="product-foot">
                  <b className="price">{money(s.price)}</b>
                  {out ? (
                    <span className="muted">Back soon</span>
                  ) : qty === 0 ? (
                    <button className="btn small primary" onClick={() => add(s, 1)}><Icon name="plus" size={16} /> Add</button>
                  ) : (
                    <Stepper value={qty} min={0} max={s.quantity_available} onChange={(n) => add(s, n)} label={`Quantity of ${s.sweet_name}`} />
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ))}

      {count > 0 && (
        <button className="cart-bar" onClick={openCart}>
          <span><Icon name="cart" size={20} /> {count} {count === 1 ? "item" : "items"}</span>
          <b>View cart · {money(total)}</b>
        </button>
      )}

      {pendingStore && (
        <ConfirmModal
          title="Switch branch?" confirmText="Switch and clear cart" danger
          message="Each branch has its own stock, so your current cart will be emptied if you switch."
          onClose={() => setPendingStore(null)}
          onConfirm={() => { cartApi.clear(); setStore(pendingStore); setPendingStore(null); }}
        />
      )}
    </>
  );
}
