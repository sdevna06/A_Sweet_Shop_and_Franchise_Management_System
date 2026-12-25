import { useState } from "react";
import Icon from "../../components/Icon";
import Logo from "../../components/Logo";
import { Avatar } from "../../components/ui";
import { useHashRoute } from "../../lib/hooks";
import { cx } from "../../lib/format";

import Dashboard from "./Dashboard";
import Orders from "./Orders";
import Rewards from "./Rewards";
import Customers from "./Customers";
import Sweets from "./Sweets";
import Franchises from "./Franchises";
import Transfers from "./Transfers";
import Production from "./Production";
import Ingredients from "./Ingredients";

const NAV = [
  { group: "Overview", items: [{ id: "dashboard", label: "Dashboard", icon: "home" }] },
  { group: "Selling", items: [
    { id: "orders", label: "Orders", icon: "receipt" },
    { id: "customers", label: "Customers", icon: "users" },
    { id: "rewards", label: "Rewards", icon: "gift" },
  ] },
  { group: "Catalogue", items: [{ id: "sweets", label: "Sweets", icon: "sweets" }] },
  { group: "Network", items: [
    { id: "franchises", label: "Franchises", icon: "store" },
    { id: "transfers", label: "Stock transfers", icon: "truck" },
  ] },
  { group: "Kitchen", items: [
    { id: "production", label: "Production", icon: "factory" },
    { id: "ingredients", label: "Ingredients", icon: "flask" },
  ] },
];

const PAGES = {
  dashboard: Dashboard, orders: Orders, customers: Customers, rewards: Rewards, sweets: Sweets,
  franchises: Franchises, transfers: Transfers, production: Production, ingredients: Ingredients,
};

export default function AdminApp({ user, theme, onToggleTheme, onLogout }) {
  const [route, go] = useHashRoute(Object.keys(PAGES), "dashboard");
  const [open, setOpen] = useState(false);
  const Page = PAGES[route];

  const navigate = (id) => { go(id); setOpen(false); };

  return (
    <div className="admin">
      <aside className={cx("rail", open && "open")}>
        <div className="rail-top">
          <Logo />
          <button className="icon-btn rail-close" onClick={() => setOpen(false)} aria-label="Close menu"><Icon name="x" /></button>
        </div>

        <nav aria-label="Main">
          {NAV.map((g) => (
            <div className="rail-group" key={g.group}>
              <div className="rail-heading">{g.group}</div>
              {g.items.map((it) => (
                <button key={it.id} className={cx("rail-link", route === it.id && "on")}
                        aria-current={route === it.id ? "page" : undefined} onClick={() => navigate(it.id)}>
                  <Icon name={it.icon} size={19} />{it.label}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="rail-user">
          <Avatar name={user.name} />
          <div>
            <b>{user.name}</b>
            <span className="muted">Admin</span>
          </div>
        </div>
      </aside>
      {open && <div className="rail-scrim" onClick={() => setOpen(false)} />}

      <div className="admin-main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Icon name="menu" /></button>
          <div className="topbar-spacer" />
          <button className="icon-btn" onClick={onToggleTheme} aria-label="Switch light or dark theme">
            <Icon name={theme === "dark" ? "sun" : "moon"} />
          </button>
          <button className="btn ghost small" onClick={onLogout}><Icon name="logout" size={16} /> Sign out</button>
        </header>
        <main className="content" key={route}>
          <Page go={go} />
        </main>
      </div>
    </div>
  );
}
