import { useFetch } from "../../lib/hooks";
import { money, num } from "../../lib/format";
import { Async, DataTable, StatusBadge } from "../../components/ui";
import RedeemPanel from "../../components/RedeemPanel";
import { Ring } from "../../components/Charts";
import { useCustomer } from "./context";

export default function MyRewards() {
  const { me, refreshMe, franchises, storeId, go } = useCustomer();
  const history = useFetch(me ? `/rewards/customer/${me.customer_id}` : null);

  const points = me?.reward_points ?? 0;
  const toNext = 100 - (points % 100);

  const columns = [
    { key: "transaction_date", label: "Date", type: "datetime" },
    { key: "transaction_type", label: "Activity", render: (r) => <StatusBadge status={r.transaction_type} /> },
    { key: "order_id", label: "Order", render: (r) => (r.order_id ? `#${r.order_id}` : "-") },
    { key: "franchise_name", label: "Branch" },
    { key: "points", label: "Points", type: "number", render: (r) => <b className={r.points < 0 ? "neg" : "pos"}>{r.points > 0 ? "+" : ""}{num(r.points)}</b> },
    { key: "cashback_amount", label: "Cashback", type: "money", render: (r) => (r.cashback_amount > 0 ? money(r.cashback_amount) : "-") },
  ];

  return (
    <>
      <div className="shop-title"><h1>Rewards</h1><p>Earn 1 point for every ₹10 you spend. Every 100 points is ₹10 off.</p></div>

      <section className="panel points-panel">
        <Ring value={points % 100} max={100} size={160} stroke={13}>
          <b className="ring-num">{num(points)}</b><span className="muted">points</span>
        </Ring>
        <div className="points-info">
          <h3>{money(Math.floor(points / 100) * 10)} ready to redeem</h3>
          <p className="muted">
            {toNext} more points until your next ₹10.
            {me && ` You have earned ${money(me.cashback_earned)} in cashback so far.`}
          </p>
          {me && <RedeemPanel balance={points} franchises={franchises} defaultFranchiseId={storeId} onRedeemed={() => { refreshMe(); history.reload(); }} />}
          <button className="link-btn" onClick={() => go("shop")}>Earn more by ordering</button>
        </div>
      </section>

      <h2 className="section-title">History</h2>
      <Async loading={history.loading} error={history.error} onRetry={history.reload}>
        <DataTable columns={columns} rows={history.data || []} rowKey="reward_transaction_id" pageSize={8}
                   searchable={false} emptyTitle="No activity yet" emptyText="Place an order to start earning points." />
      </Async>
    </>
  );
}
