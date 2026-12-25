import { useMemo, useState } from "react";
import api, { errorText } from "../../lib/api";
import { useFetch } from "../../lib/hooks";
import { fmtDate, money, num, timeAgo } from "../../lib/format";
import { Async, Modal, PageHeader, Segmented, useToast } from "../../components/ui";
import { AreaChart, HBars } from "../../components/Charts";
import Icon from "../../components/Icon";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function Dashboard({ go }) {
  const summary = useFetch("/dashboard");
  const analytics = useFetch("/dashboard/analytics");
  const low = useFetch("/dashboard/low-stock");
  const [range, setRange] = useState(30);
  const [restock, setRestock] = useState(null);

  const series = useMemo(() => (analytics.data ? analytics.data.daily.slice(-range) : []), [analytics.data, range]);
  const rangeSales = series.reduce((s, d) => s + d.sales, 0);
  const rangeOrders = series.reduce((s, d) => s + d.orders, 0);

  const s = summary.data;
  const a = analytics.data;

  return (
    <>
      <PageHeader
        title={`${greeting()}`}
        subtitle={`Here is how the branches are doing. Today is ${fmtDate(new Date().toISOString().slice(0, 10))}.`}
        actions={<button className="btn ghost small" onClick={() => { summary.reload(); analytics.reload(); low.reload(); }}><Icon name="refresh" size={16} /> Refresh</button>}
      />

      <div className="dash-top">
        <section className="panel sales-panel">
          <div className="panel-head">
            <div>
              <div className="muted">Sales, last {range} days</div>
              <div className="big-number">{money(rangeSales)}</div>
              <div className="muted">{num(rangeOrders)} orders · average {money(rangeOrders ? rangeSales / rangeOrders : 0)} each</div>
            </div>
            <Segmented label="Time range" value={range} onChange={setRange}
              options={[{ value: 7, label: "7 days" }, { value: 30, label: "30 days" }, { value: 90, label: "90 days" }]} />
          </div>
          <Async loading={analytics.loading} error={analytics.error} onRetry={analytics.reload} lines={6}>
            {a && <AreaChart data={series} />}
          </Async>
        </section>

        <section className="panel glance">
          <h3>At a glance</h3>
          <Async loading={summary.loading} error={summary.error} onRetry={summary.reload} lines={6}>
            {s && (
              <dl className="glance-list">
                <div><dt>Sales today</dt><dd>{money(s.sales_today)}<small>{s.orders_today} orders</small></dd></div>
                <div><dt>All-time sales</dt><dd>{money(s.total_sales)}<small>{num(s.total_orders)} orders</small></dd></div>
                <div><dt>Customers</dt><dd>{num(s.total_customers)}</dd></div>
                <div><dt>Sweets on the menu</dt><dd>{num(s.total_sweets)}</dd></div>
                <div><dt>Franchises</dt><dd>{num(s.total_franchises)}</dd></div>
                <button className="glance-link" onClick={() => go("transfers")}>
                  <dt>Transfers on the way</dt><dd>{s.open_transfers}<Icon name="chevron" size={16} /></dd>
                </button>
                <button className="glance-link" onClick={() => go("franchises")}>
                  <dt>Sold-out shelf lines</dt><dd>{s.sold_out_lines}<Icon name="chevron" size={16} /></dd>
                </button>
              </dl>
            )}
          </Async>
        </section>
      </div>

      <div className="dash-mid">
        <section className="panel">
          <h3>Best sellers</h3>
          <p className="muted small-text">Units sold, all time</p>
          <Async loading={analytics.loading} error={analytics.error} onRetry={analytics.reload}>
            {a && <HBars format={(v) => `${num(v)} sold`} items={a.topSweets.map((t) => ({ label: t.sweet_name, value: t.units, sub: t.category_name }))} />}
          </Async>
        </section>

        <section className="panel">
          <h3>Sales by branch</h3>
          <p className="muted small-text">All time</p>
          <Async loading={analytics.loading} error={analytics.error} onRetry={analytics.reload}>
            {a && <HBars tone="saffron" items={a.byFranchise.map((f) => ({ label: f.franchise_name, value: f.sales, sub: `${f.city} · ${num(f.orders)} orders` }))} />}
          </Async>
        </section>

        <section className="panel">
          <h3>Sales by category</h3>
          <p className="muted small-text">All time</p>
          <Async loading={analytics.loading} error={analytics.error} onRetry={analytics.reload}>
            {a && <HBars tone="pista" items={a.byCategory.map((c) => ({ label: c.category_name, value: c.sales }))} />}
          </Async>
        </section>
      </div>

      <div className="dash-bottom">
        <section className="panel">
          <div className="panel-head">
            <h3>Ingredients running low</h3>
            <button className="link-btn" onClick={() => go("ingredients")}>See all ingredients</button>
          </div>
          <Async loading={low.loading} error={low.error} onRetry={low.reload}>
            {low.data?.length === 0 && <div className="success-box"><Icon name="check" /> Every ingredient is above its minimum level.</div>}
            {low.data?.length > 0 && (
              <ul className="rows">
                {low.data.map((i) => (
                  <li key={i.ingredient_id}>
                    <div>
                      <b>{i.ingredient_name}</b>
                      <span className="muted">{num(i.quantity_available)} {i.unit} left, minimum {num(i.minimum_stock)}</span>
                    </div>
                    <button className="btn small" onClick={() => setRestock(i)}><Icon name="plus" size={15} /> Restock</button>
                  </li>
                ))}
              </ul>
            )}
          </Async>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>Latest orders</h3>
            <button className="link-btn" onClick={() => go("orders")}>All orders</button>
          </div>
          <Async loading={analytics.loading} error={analytics.error} onRetry={analytics.reload}>
            {a && (
              <ul className="rows">
                {a.recentOrders.map((o) => (
                  <li key={o.order_id}>
                    <div>
                      <b>{o.customer_name}</b>
                      <span className="muted">{o.franchise_name} · {timeAgo(o.order_date)}</span>
                    </div>
                    <b className="num">{money(o.total_amount)}</b>
                  </li>
                ))}
              </ul>
            )}
          </Async>
        </section>

        <section className="panel">
          <h3>Top customers</h3>
          <Async loading={analytics.loading} error={analytics.error} onRetry={analytics.reload}>
            {a && (
              <ol className="rows ranked">
                {a.topCustomers.map((c) => (
                  <li key={c.customer_id}>
                    <div>
                      <b>{c.customer_name}</b>
                      <span className="muted">{c.orders} orders</span>
                    </div>
                    <b className="num">{money(c.spent)}</b>
                  </li>
                ))}
              </ol>
            )}
          </Async>
        </section>
      </div>

      {restock && <RestockModal item={restock} onClose={() => setRestock(null)} onDone={() => { setRestock(null); low.reload(); }} />}
    </>
  );
}

export function RestockModal({ item, onClose, onDone }) {
  const toast = useToast();
  const suggested = Math.max(Math.ceil(item.minimum_stock * 2 - item.quantity_available), 1);
  const [qty, setQty] = useState(suggested);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    try {
      setBusy(true);
      await api.post(`/ingredients/${item.ingredient_id}/restock`, { quantity: Number(qty) });
      toast.success(`Added ${num(qty)} ${item.unit} of ${item.ingredient_name}.`);
      onDone();
    } catch (e) {
      toast.error(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Restock ${item.ingredient_name}`} onClose={onClose} size="sm"
      footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !(Number(qty) > 0)} onClick={save}>Add stock</button></>}
    >
      <p className="muted">
        {num(item.quantity_available)} {item.unit} in stock, minimum {num(item.minimum_stock)} {item.unit}.
        We filled in enough to bring it to twice the minimum.
      </p>
      <label className="field">Quantity to add ({item.unit})
        <input type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} />
      </label>
    </Modal>
  );
}
