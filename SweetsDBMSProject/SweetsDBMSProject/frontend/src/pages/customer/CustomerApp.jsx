import { useCallback, useEffect, useMemo, useState } from "react";
import api, { errorText } from "../../lib/api";
import { useFetch, useHashRoute, useStored } from "../../lib/hooks";
import { cx, money, num } from "../../lib/format";
import { Modal, useToast } from "../../components/ui";
import SweetArt from "../../components/SweetArt";
import { Stepper } from "../../components/ui";
import Icon from "../../components/Icon";
import Logo from "../../components/Logo";
import { CustomerContext } from "./context";
import Shop from "./Shop";
import MyOrders from "./MyOrders";
import MyRewards from "./MyRewards";
import Profile from "./Profile";

const PAGES = { shop: Shop, orders: MyOrders, rewards: MyRewards, profile: Profile };
const NAV = [
  { id: "shop", label: "Shop", icon: "sweets" },
  { id: "orders", label: "My orders", icon: "receipt" },
  { id: "rewards", label: "Rewards", icon: "gift" },
  { id: "profile", label: "Profile", icon: "user" },
];

export default function CustomerApp({ user, theme, onToggleTheme, onLogout }) {
  const toast = useToast();
  const [route, go] = useHashRoute(Object.keys(PAGES), "shop");
  const meQuery = useFetch("/me");
  const franchisesQuery = useFetch("/franchises");
  const me = meQuery.data;
  const franchises = useMemo(() => franchisesQuery.data || [], [franchisesQuery.data]);

  /* ---------- store the person is shopping from ---------- */
  const [storedStore, setStore] = useStored(`sdbms.store.${user.customer_id}`, null);
  const storeId = useMemo(() => {
    if (storedStore && franchises.some((f) => f.franchise_id === storedStore)) return storedStore;
    // first visit: guess the branch in the customer's own city
    const guess = me?.address && franchises.find((f) => me.address.toLowerCase().includes(f.city.toLowerCase()));
    return (guess || franchises[0])?.franchise_id ?? null;
  }, [storedStore, franchises, me]);
  const store = franchises.find((f) => f.franchise_id === storeId) || null;

  /* ---------- cart (kept for the browser session) ---------- */
  const cartKey = `cart.${user.user_id}`;
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(cartKey)) || { franchiseId: null, lines: {} }; }
    catch { return { franchiseId: null, lines: {} }; }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [placed, setPlaced] = useState(null);
  useEffect(() => { sessionStorage.setItem(cartKey, JSON.stringify(cart)); }, [cart, cartKey]);

  const lines = Object.values(cart.lines);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const total = lines.reduce((t, l) => t + l.qty * l.sweet.price, 0);

  const cartApi = useMemo(() => ({
    setQty(sweet, franchiseId, qty) {
      setCart((c) => {
        const lines = { ...(c.franchiseId === franchiseId ? c.lines : {}) };
        if (qty <= 0) delete lines[sweet.sweet_id];
        else lines[sweet.sweet_id] = { sweet, qty };
        return { franchiseId, lines };
      });
    },
    clear: () => setCart({ franchiseId: null, lines: {} }),
  }), []);

  const qtyOf = useCallback((id) => cart.lines[id]?.qty || 0, [cart]);
  const refreshMe = meQuery.reload;

  const ctx = {
    me, refreshMe, franchises, store, storeId, setStore, cart, cartApi, qtyOf, count, total,
    openCart: () => setCartOpen(true), go,
  };

  return (
    <CustomerContext.Provider value={ctx}>
      <div className="shop-shell">
        <header className="shop-top">
          <div className="shop-top-inner">
            <button className="logo-btn" onClick={() => go("shop")} aria-label="Sweets DBMS home"><Logo /></button>

            <nav className="shop-nav" aria-label="Main">
              {NAV.map((n) => (
                <button key={n.id} className={cx("nav-pill", route === n.id && "on")} aria-current={route === n.id ? "page" : undefined} onClick={() => go(n.id)}>
                  <Icon name={n.icon} size={18} /><span>{n.label}</span>
                </button>
              ))}
            </nav>

            <div className="shop-actions">
              <button className="points-chip" onClick={() => go("rewards")} title="Your reward points">
                <Icon name="coins" size={17} />{me ? num(me.reward_points) : "-"}<span> pts</span>
              </button>
              <button className="icon-btn" onClick={onToggleTheme} aria-label="Switch light or dark theme"><Icon name={theme === "dark" ? "sun" : "moon"} /></button>
              <button className="cart-btn" onClick={() => setCartOpen(true)} aria-label={`Open cart, ${count} items`}>
                <Icon name="cart" />
                {count > 0 && <span className="cart-count">{count}</span>}
              </button>
              <button className="icon-btn" onClick={onLogout} aria-label="Sign out" title="Sign out"><Icon name="logout" /></button>
            </div>
          </div>
        </header>

        <main className="shop-content" key={route}>
          {meQuery.error ? <div className="error-box"><Icon name="alert" />{meQuery.error}</div> : null}
          {(() => { const Page = PAGES[route]; return <Page />; })()}
        </main>
      </div>

      {cartOpen && (
        <CartDrawer
          ctx={ctx} user={user} toast={toast}
          onClose={() => setCartOpen(false)}
          onPlaced={(result) => { setCartOpen(false); setPlaced(result); }}
        />
      )}
      {placed && (
        <Modal title="Order placed" size="sm" onClose={() => setPlaced(null)}
          footer={<><button className="btn ghost" onClick={() => setPlaced(null)}>Keep shopping</button><button className="btn primary" onClick={() => { setPlaced(null); go("orders"); }}>View my orders</button></>}>
          <div className="celebrate">
            <div className="celebrate-art"><SweetArt category="Gift Boxes" id={1} size={72} /></div>
            <h3>Thank you, {user.name.split(" ")[0]}!</h3>
            <p>Order <b>#{placed.order_id}</b> for <b>{money(placed.total_amount)}</b> is confirmed at {placed.storeName}.</p>
            <p className="reward-note">+{num(placed.points_earned)} reward points. You now have <b>{num(placed.reward_balance)}</b>.</p>
          </div>
        </Modal>
      )}
    </CustomerContext.Provider>
  );
}

function CartDrawer({ ctx, toast, onClose, onPlaced }) {
  const { cart, cartApi, franchises, refreshMe } = ctx;
  const lines = Object.values(cart.lines);
  const franchise = franchises.find((f) => f.franchise_id === cart.franchiseId);
  const total = lines.reduce((t, l) => t + l.qty * l.sweet.price, 0);
  const [busy, setBusy] = useState(false);

  const checkout = async () => {
    try {
      setBusy(true);
      const { data } = await api.post("/orders", {
        franchise_id: cart.franchiseId,
        items: lines.map((l) => ({ sweet_id: l.sweet.sweet_id, quantity: l.qty })),
      });
      cartApi.clear();
      refreshMe();
      onPlaced({ ...data, storeName: franchise?.franchise_name || "your branch" });
    } catch (e) {
      toast.error(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Modal title="Your cart" side onClose={onClose}
      footer={lines.length > 0 && (
        <div className="cart-foot">
          <div className="cart-sum"><span>Total</span><b>{money(total)}</b></div>
          <div className="muted small-text">You will earn {Math.floor(total / 10)} reward points</div>
          <button className="btn primary block" disabled={busy} onClick={checkout}>{busy ? "Placing order..." : `Place order · ${money(total)}`}</button>
        </div>
      )}>
      {lines.length === 0 ? (
        <div className="empty">
          <Icon name="cart" size={34} /><b>Your cart is empty</b>
          <p className="muted">Add a few sweets and they will show up here.</p>
          <button className="btn" onClick={onClose}>Browse sweets</button>
        </div>
      ) : (
        <>
          {franchise && <p className="muted cart-store"><Icon name="pin" size={16} /> Collecting from {franchise.franchise_name}, {franchise.city}</p>}
          <ul className="cart-lines">
            {lines.map((l) => (
              <li key={l.sweet.sweet_id}>
                <SweetArt category={l.sweet.category_name} id={l.sweet.sweet_id} size={48} />
                <div className="cart-line-info">
                  <b>{l.sweet.sweet_name}</b>
                  <span className="muted">{money(l.sweet.price)} each</span>
                  <Stepper value={l.qty} min={0} max={l.sweet.max} label={`Quantity of ${l.sweet.sweet_name}`}
                           onChange={(n) => cartApi.setQty(l.sweet, cart.franchiseId, n)} />
                </div>
                <div className="cart-line-total">
                  <b>{money(l.qty * l.sweet.price)}</b>
                  <button className="link-btn" onClick={() => cartApi.setQty(l.sweet, cart.franchiseId, 0)}>Remove</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}
