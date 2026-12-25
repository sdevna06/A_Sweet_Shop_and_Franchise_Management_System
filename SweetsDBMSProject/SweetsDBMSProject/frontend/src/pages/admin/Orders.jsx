import { useMemo, useState } from "react";
import api, { errorText } from "../../lib/api";
import { useFetch } from "../../lib/hooks";
import { money, num } from "../../lib/format";
import { Async, DataTable, Modal, PageHeader, SearchBox, Stepper, EmptyState, Skeleton, useToast } from "../../components/ui";
import OrderDetail from "../../components/OrderParts";
import SweetArt from "../../components/SweetArt";
import Icon from "../../components/Icon";

export default function Orders() {
  const { data, loading, error, reload } = useFetch("/orders");
  const [open, setOpen] = useState(null);
  const [creating, setCreating] = useState(false);

  const columns = [
    { key: "order_id", label: "Order", type: "number", render: (r) => `#${r.order_id}` },
    { key: "order_date", label: "Placed", type: "datetime" },
    { key: "customer_name", label: "Customer", render: (r) => <b>{r.customer_name}</b> },
    { key: "franchise_name", label: "Franchise", render: (r) => <>{r.franchise_name}<span className="sub">{r.city}</span></> },
    { key: "item_count", label: "Items", type: "number" },
    { key: "total_amount", label: "Total", type: "money" },
  ];

  return (
    <>
      <PageHeader
        title="Orders" subtitle="Every sale across all branches. Select an order to see what was in it."
        actions={<button className="btn primary" onClick={() => setCreating(true)}><Icon name="plus" size={18} /> New order</button>}
      />
      <Async loading={loading} error={error} onRetry={reload}>
        <DataTable
          columns={columns} rows={data || []} rowKey="order_id" pageSize={12}
          searchPlaceholder="Search by customer, branch or order number" exportName="orders"
          initialSort={{ key: "order_date", dir: "desc" }}
          onRowClick={setOpen}
          rowActions={(r) => <button className="btn small ghost" onClick={() => setOpen(r)}><Icon name="eye" size={15} /> View</button>}
        />
      </Async>
      {open && <Modal title={`Order #${open.order_id}`} onClose={() => setOpen(null)}><OrderDetail orderId={open.order_id} /></Modal>}
      {creating && <OrderBuilder onClose={() => setCreating(false)} onCreated={() => { setCreating(false); reload(); }} />}
    </>
  );
}

/* ---------- Create an order on behalf of a customer ---------- */
function OrderBuilder({ onClose, onCreated }) {
  const toast = useToast();
  const customers = useFetch("/customers");
  const franchises = useFetch("/franchises");
  const [franchiseId, setFranchiseId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const inventory = useFetch(franchiseId ? `/franchises/${franchiseId}/inventory` : null);
  const [cart, setCart] = useState({});      // sweet_id -> qty
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [busy, setBusy] = useState(false);

  const stock = useMemo(() => inventory.data || [], [inventory.data]);
  const cats = useMemo(() => [...new Set(stock.map((s) => s.category_name))], [stock]);
  const visible = stock.filter((s) =>
    (cat === "all" || s.category_name === cat) && s.sweet_name.toLowerCase().includes(q.trim().toLowerCase()));

  const lines = stock.filter((s) => cart[s.sweet_id] > 0);
  const total = lines.reduce((t, s) => t + s.price * cart[s.sweet_id], 0);
  const setQty = (id, n) => setCart((c) => ({ ...c, [id]: n }));

  const place = async () => {
    try {
      setBusy(true);
      const { data } = await api.post("/orders", {
        customer_id: Number(customerId), franchise_id: Number(franchiseId),
        items: lines.map((s) => ({ sweet_id: s.sweet_id, quantity: cart[s.sweet_id] })),
      });
      toast.success(`Order #${data.order_id} placed for ${money(data.total_amount)}. ${data.points_earned} points earned.`);
      onCreated();
    } catch (e) {
      toast.error(errorText(e));
      inventory.reload();
      setBusy(false);
    }
  };

  const ready = customerId && franchiseId && lines.length > 0;

  return (
    <Modal
      title="New order" size="xl" onClose={onClose}
      footer={
        <>
          <span className="foot-total">{lines.length} sweets · <b>{money(total)}</b> · {Math.floor(total / 10)} points</span>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!ready || busy} onClick={place}>{busy ? "Placing..." : "Place order"}</button>
        </>
      }
    >
      <div className="field-row">
        <label className="field">Franchise branch
          <select value={franchiseId} onChange={(e) => { setFranchiseId(e.target.value); setCart({}); }}>
            <option value="">Choose a branch</option>
            {(franchises.data || []).map((f) => <option key={f.franchise_id} value={f.franchise_id}>{f.franchise_name}, {f.city}</option>)}
          </select>
        </label>
        <label className="field">Customer
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">Choose a customer</option>
            {(customers.data || []).map((c) => <option key={c.customer_id} value={c.customer_id}>{c.customer_name}</option>)}
          </select>
        </label>
      </div>

      {!franchiseId && <EmptyState title="Pick a branch first" text="Each branch has its own stock, so the menu depends on where the order is placed." />}
      {franchiseId && inventory.loading && <Skeleton lines={6} />}
      {franchiseId && inventory.data && (
        <div className="builder">
          <div className="builder-menu">
            <div className="builder-tools">
              <SearchBox value={q} onChange={setQ} placeholder="Search sweets" />
              <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
                <option value="all">All categories</option>
                {cats.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <ul className="pick-list">
              {visible.map((s) => {
                const qty = cart[s.sweet_id] || 0;
                const out = s.quantity_available === 0;
                return (
                  <li key={s.sweet_id} className={out ? "out" : ""}>
                    <SweetArt category={s.category_name} id={s.sweet_id} size={38} />
                    <div className="pick-info"><b>{s.sweet_name}</b><span className="muted">{money(s.price)} · {out ? "Sold out" : `${num(s.quantity_available)} in stock`}</span></div>
                    {out ? null : qty === 0
                      ? <button className="btn small" onClick={() => setQty(s.sweet_id, 1)}>Add</button>
                      : <Stepper value={qty} min={0} max={s.quantity_available} onChange={(n) => setQty(s.sweet_id, n)} label={`Quantity of ${s.sweet_name}`} />}
                  </li>
                );
              })}
              {visible.length === 0 && <li className="muted pad">No sweets match.</li>}
            </ul>
          </div>

          <aside className="builder-summary">
            <h4>This order</h4>
            {lines.length === 0 ? <p className="muted">Add sweets from the list.</p> : (
              <ul className="rows compact">
                {lines.map((s) => (
                  <li key={s.sweet_id}>
                    <div><b>{s.sweet_name}</b><span className="muted">{cart[s.sweet_id]} × {money(s.price)}</span></div>
                    <b className="num">{money(s.price * cart[s.sweet_id])}</b>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </Modal>
  );
}
