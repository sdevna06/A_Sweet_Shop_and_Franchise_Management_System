import { useFetch } from "../lib/hooks";
import { fmtDateTime, money, num } from "../lib/format";
import { ErrorState, Skeleton } from "./ui";
import SweetArt from "./SweetArt";

// The inside of an order: who/where/when, then the line items.
export default function OrderDetail({ orderId, showCustomer = true }) {
  const { data, loading, error, reload } = useFetch(`/orders/${orderId}`);

  if (loading) return <Skeleton lines={5} />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { order, items } = data;
  return (
    <div className="order-detail">
      <dl className="facts">
        {showCustomer && <div><dt>Customer</dt><dd>{order.customer_name}</dd></div>}
        <div><dt>Branch</dt><dd>{order.franchise_name}, {order.city}</dd></div>
        <div><dt>Placed</dt><dd>{fmtDateTime(order.order_date)}</dd></div>
        <div><dt>Points earned</dt><dd>{num(order.points_earned)}</dd></div>
      </dl>
      <table className="mini-table">
        <thead><tr><th>Sweet</th><th className="right">Qty</th><th className="right">Price</th><th className="right">Total</th></tr></thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.order_item_id}>
              <td><span className="with-art"><SweetArt category={i.category_name} id={i.sweet_id} size={28} />{i.sweet_name}</span></td>
              <td className="right num">{i.quantity}</td>
              <td className="right num">{money(i.price)}</td>
              <td className="right num">{money(i.item_total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><td colSpan="3">Order total</td><td className="right num"><b>{money(order.total_amount)}</b></td></tr></tfoot>
      </table>
    </div>
  );
}
