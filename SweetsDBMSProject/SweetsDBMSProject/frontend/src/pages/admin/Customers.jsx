import { useState } from "react";
import api, { errorText } from "../../lib/api";
import { useFetch } from "../../lib/hooks";
import { fmtDate, fmtShort, money, num } from "../../lib/format";
import { Async, Avatar, DataTable, ErrorState, Modal, PageHeader, Skeleton, StatusBadge, useToast } from "../../components/ui";
import Icon from "../../components/Icon";

export default function Customers() {
  const { data, loading, error, reload } = useFetch("/customers");
  const [viewing, setViewing] = useState(null);
  const [editing, setEditing] = useState(null);   // null | "new" | customer

  const columns = [
    { key: "customer_id", label: "ID", type: "number" },
    {
      key: "customer_name", label: "Customer",
      render: (r) => <span className="with-art"><Avatar name={r.customer_name} size={34} /><span><b>{r.customer_name}</b><span className="sub">{r.email || "no email"}</span></span></span>,
    },
    { key: "phone", label: "Phone" },
    { key: "address", label: "Address", render: (r) => <span className="clamp-1">{r.address || "-"}</span> },
    { key: "order_count", label: "Orders", type: "number" },
    { key: "total_spent", label: "Spent", type: "money" },
    { key: "reward_points", label: "Points", type: "number" },
  ];

  return (
    <>
      <PageHeader
        title="Customers"
        subtitle={data ? `${data.length} customers. Select one to see their orders and rewards.` : "Customer details and loyalty points."}
        actions={<button className="btn primary" onClick={() => setEditing("new")}><Icon name="plus" size={18} /> Add customer</button>}
      />
      <Async loading={loading} error={error} onRetry={reload}>
        <DataTable
          columns={columns} rows={data || []} rowKey="customer_id" pageSize={12}
          searchPlaceholder="Search name, phone, city, email" exportName="customers"
          onRowClick={setViewing}
          rowActions={(r) => <button className="btn small ghost" onClick={() => setEditing(r)}><Icon name="edit" size={15} /> Edit</button>}
        />
      </Async>
      {viewing && <CustomerModal customer={viewing} onClose={() => setViewing(null)} onEdit={() => { setEditing(viewing); setViewing(null); }} />}
      {editing && <CustomerForm customer={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </>
  );
}

function CustomerModal({ customer, onClose, onEdit }) {
  const orders = useFetch(`/orders?customer_id=${customer.customer_id}`);
  const rewards = useFetch(`/rewards/customer/${customer.customer_id}`);

  return (
    <Modal
      title={customer.customer_name} onClose={onClose} size="lg"
      footer={<button className="btn ghost" onClick={onEdit}><Icon name="edit" size={16} /> Edit details</button>}
    >
      <dl className="facts">
        <div><dt>Phone</dt><dd>{customer.phone || "-"}</dd></div>
        <div><dt>Email</dt><dd>{customer.email || "-"}</dd></div>
        <div><dt>Address</dt><dd>{customer.address || "-"}</dd></div>
        <div><dt>Login</dt><dd>{customer.username || "No login yet"}</dd></div>
        <div><dt>Reward points</dt><dd>{num(customer.reward_points)}</dd></div>
        <div><dt>Total spent</dt><dd>{money(customer.total_spent)} in {customer.order_count} orders</dd></div>
      </dl>

      <div className="two-col">
        <section>
          <h4>Recent orders</h4>
          {orders.loading && <Skeleton lines={3} />}
          {orders.error && <ErrorState message={orders.error} onRetry={orders.reload} />}
          {orders.data && (orders.data.length === 0 ? <p className="muted">No orders yet.</p> : (
            <ul className="rows compact">
              {orders.data.slice(0, 6).map((o) => (
                <li key={o.order_id}><div><b>Order #{o.order_id}</b><span className="muted">{fmtShort(o.order_date)} · {o.franchise_name}</span></div><b className="num">{money(o.total_amount)}</b></li>
              ))}
            </ul>
          ))}
        </section>
        <section>
          <h4>Reward history</h4>
          {rewards.loading && <Skeleton lines={3} />}
          {rewards.error && <ErrorState message={rewards.error} onRetry={rewards.reload} />}
          {rewards.data && (rewards.data.length === 0 ? <p className="muted">No reward activity yet.</p> : (
            <ul className="rows compact">
              {rewards.data.slice(0, 6).map((r) => (
                <li key={r.reward_transaction_id}>
                  <div><StatusBadge status={r.transaction_type} /><span className="muted"> {fmtDate(r.transaction_date)}</span></div>
                  <b className={"num " + (r.points < 0 ? "neg" : "pos")}>{r.points > 0 ? "+" : ""}{r.points}</b>
                </li>
              ))}
            </ul>
          ))}
        </section>
      </div>
    </Modal>
  );
}

function CustomerForm({ customer, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({
    customer_name: customer?.customer_name || "", phone: customer?.phone || "", email: customer?.email || "", address: customer?.address || "",
    username: "", password: "",
  });
  const [withLogin, setWithLogin] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e?.preventDefault();
    setError("");
    if (form.customer_name.trim().length < 2) return setError("Enter the customer's name.");
    try {
      setBusy(true);
      const body = { ...form };
      if (!withLogin || customer) { delete body.username; delete body.password; }
      if (customer) await api.put(`/customers/${customer.customer_id}`, body);
      else await api.post("/customers", body);
      toast.success(customer ? "Customer updated." : `${form.customer_name} added.`);
      onSaved();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <Modal
      title={customer ? `Edit ${customer.customer_name}` : "Add a customer"} onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save} disabled={busy}>{customer ? "Save changes" : "Add customer"}</button></>}
    >
      <form onSubmit={save} noValidate>
        <label className="field">Full name<input value={form.customer_name} onChange={set("customer_name")} /></label>
        <div className="field-row">
          <label className="field">Phone<input value={form.phone} onChange={set("phone")} inputMode="tel" /></label>
          <label className="field">Email<input type="email" value={form.email} onChange={set("email")} /></label>
        </div>
        <label className="field">Address<input value={form.address} onChange={set("address")} /></label>

        {!customer && (
          <>
            <label className="check"><input type="checkbox" checked={withLogin} onChange={(e) => setWithLogin(e.target.checked)} /> Also create a login so they can order online</label>
            {withLogin && (
              <div className="field-row">
                <label className="field">Username<input value={form.username} onChange={set("username")} autoCapitalize="none" /></label>
                <label className="field">Temporary password<input type="text" value={form.password} onChange={set("password")} placeholder="6+ characters" /></label>
              </div>
            )}
          </>
        )}
        {error && <div className="form-error" role="alert"><Icon name="alert" size={18} />{error}</div>}
        <button className="visually-hidden" type="submit" tabIndex={-1}>Save</button>
      </form>
    </Modal>
  );
}
