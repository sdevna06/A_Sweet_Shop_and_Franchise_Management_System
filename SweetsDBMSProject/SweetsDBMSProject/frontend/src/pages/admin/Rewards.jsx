import { useState } from "react";
import { useFetch } from "../../lib/hooks";
import { money, num } from "../../lib/format";
import { Async, DataTable, PageHeader, StatusBadge, EmptyState } from "../../components/ui";
import RedeemPanel from "../../components/RedeemPanel";
import { Ring } from "../../components/Charts";

export default function Rewards() {
  const customers = useFetch("/customers");
  const franchises = useFetch("/franchises");
  const [id, setId] = useState("");
  const customer = useFetch(id ? `/customers/${id}` : null);
  const history = useFetch(id ? `/rewards/customer/${id}` : null);

  const c = customer.data;
  const refresh = () => { customer.reload(); history.reload(); };

  const columns = [
    { key: "reward_transaction_id", label: "ID", type: "number" },
    { key: "transaction_date", label: "Date", type: "datetime" },
    { key: "transaction_type", label: "Type", render: (r) => <StatusBadge status={r.transaction_type} /> },
    { key: "order_id", label: "Order", render: (r) => (r.order_id ? `#${r.order_id}` : "-") },
    { key: "franchise_name", label: "Branch" },
    { key: "points", label: "Points", type: "number", render: (r) => <b className={r.points < 0 ? "neg" : "pos"}>{r.points > 0 ? "+" : ""}{num(r.points)}</b> },
    { key: "cashback_amount", label: "Cashback", type: "money", render: (r) => (r.cashback_amount > 0 ? money(r.cashback_amount) : "-") },
  ];

  return (
    <>
      <PageHeader title="Rewards" subtitle="Customers earn 1 point per ₹10 spent. Every 100 points can be redeemed for ₹10 cashback." />

      <section className="panel">
        <label className="field narrow">Customer
          <select value={id} onChange={(e) => setId(e.target.value)}>
            <option value="">Choose a customer</option>
            {(customers.data || []).map((x) => <option key={x.customer_id} value={x.customer_id}>{x.customer_name} ({x.reward_points} pts)</option>)}
          </select>
        </label>
      </section>

      {!id && <EmptyState title="Choose a customer" text="Their balance, history and a redeem form will show up here." />}

      {id && (
        <Async loading={customer.loading || history.loading} error={customer.error || history.error} onRetry={refresh}>
          {c && (
            <>
              <section className="panel points-panel">
                <Ring value={c.reward_points % 100} max={100} size={132} stroke={11}>
                  <b className="ring-num">{num(c.reward_points)}</b><span className="muted">points</span>
                </Ring>
                <div className="points-info">
                  <h3>{c.customer_name}</h3>
                  <p className="muted">
                    Worth {money(Math.floor(c.reward_points / 100) * 10)} in cashback right now.
                    {" "}{100 - (c.reward_points % 100)} more points until the next ₹10.
                  </p>
                  <RedeemPanel
                    balance={c.reward_points} franchises={franchises.data || []} customerId={c.customer_id}
                    onRedeemed={refresh}
                  />
                </div>
              </section>
              <DataTable columns={columns} rows={history.data || []} rowKey="reward_transaction_id" pageSize={10}
                         searchPlaceholder="Search history" exportName={`rewards-${c.customer_id}`} emptyTitle="No reward activity yet" />
            </>
          )}
        </Async>
      )}
    </>
  );
}
