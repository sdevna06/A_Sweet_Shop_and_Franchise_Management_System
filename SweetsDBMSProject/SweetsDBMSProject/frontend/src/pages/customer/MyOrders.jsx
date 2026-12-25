import { useState } from "react";
import api, { errorText } from "../../lib/api";
import { useFetch } from "../../lib/hooks";
import { fmtDateTime, money, num } from "../../lib/format";
import { Async, EmptyState, useToast } from "../../components/ui";
import OrderDetail from "../../components/OrderParts";
import Icon from "../../components/Icon";
import { useCustomer } from "./context";

export default function MyOrders() {
  const toast = useToast();
  const { cartApi, setStore, openCart, go } = useCustomer();
  const { data, loading, error, reload } = useFetch("/orders");
  const [open, setOpen] = useState(null);
  const [busyId, setBusyId] = useState(null);

  // Put the same sweets back in the cart, limited to what is on the shelf today
  const reorder = async (order) => {
    try {
      setBusyId(order.order_id);
      const [{ data: detail }, { data: stock }] = await Promise.all([
        api.get(`/orders/${order.order_id}`),
        api.get(`/franchises/${order.franchise_id}/inventory`),
      ]);
      const shelf = new Map(stock.map((s) => [s.sweet_id, s]));
      let added = 0, trimmed = 0;
      setStore(order.franchise_id);
      cartApi.clear();
      detail.items.forEach((i) => {
        const s = shelf.get(i.sweet_id);
        if (!s || s.quantity_available === 0) { trimmed++; return; }
        const qty = Math.min(i.quantity, s.quantity_available);
        if (qty < i.quantity) trimmed++;
        added++;
        cartApi.setQty({ sweet_id: s.sweet_id, sweet_name: s.sweet_name, price: s.price, category_name: s.category_name, max: s.quantity_available }, order.franchise_id, qty);
      });
      if (!added) toast.error("None of those sweets are in stock at that branch right now.");
      else {
        toast.success(trimmed ? "Added to your cart. A few items were reduced or skipped because of stock." : "Added to your cart.");
        openCart();
      }
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="shop-title"><h1>My orders</h1><p>{data ? `${data.length} orders so far.` : "Everything you have ordered."}</p></div>
      <Async loading={loading} error={error} onRetry={reload}>
        {data?.length === 0 ? (
          <EmptyState title="No orders yet" text="Your first order will show up here." action={<button className="btn primary" onClick={() => go("shop")}>Start shopping</button>} />
        ) : (
          <ul className="order-list">
            {(data || []).map((o) => {
              const isOpen = open === o.order_id;
              return (
                <li key={o.order_id} className={isOpen ? "open" : ""}>
                  <button className="order-row" onClick={() => setOpen(isOpen ? null : o.order_id)} aria-expanded={isOpen}>
                    <div>
                      <b>Order #{o.order_id}</b>
                      <span className="muted">{fmtDateTime(o.order_date)}</span>
                    </div>
                    <div className="order-where"><span>{o.franchise_name}</span><span className="muted">{o.city}</span></div>
                    <div className="muted">{num(o.item_count)} items</div>
                    <b className="num">{money(o.total_amount)}</b>
                    <Icon name="chevron" className="chev" size={18} />
                  </button>
                  {isOpen && (
                    <div className="order-open">
                      <OrderDetail orderId={o.order_id} showCustomer={false} />
                      <button className="btn" disabled={busyId === o.order_id} onClick={() => reorder(o)}>
                        <Icon name="refresh" size={16} /> {busyId === o.order_id ? "Adding..." : "Order again"}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Async>
    </>
  );
}
