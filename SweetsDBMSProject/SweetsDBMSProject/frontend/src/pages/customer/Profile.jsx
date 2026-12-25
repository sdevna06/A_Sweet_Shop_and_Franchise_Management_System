import { useState } from "react";
import api, { errorText } from "../../lib/api";
import { fmtDate, money, num } from "../../lib/format";
import { Avatar, Skeleton, useToast } from "../../components/ui";
import Icon from "../../components/Icon";
import { useCustomer } from "./context";

export default function Profile() {
  const toast = useToast();
  const { me, refreshMe } = useCustomer();
  const [draft, setDraft] = useState(null);       // what the person has typed (null = untouched)
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState({ current_password: "", new_password: "" });
  const [pwError, setPwError] = useState("");

  if (!me) return <Skeleton lines={6} />;

  const saved = { customer_name: me.customer_name || "", phone: me.phone || "", email: me.email || "", address: me.address || "" };
  const form = draft ?? saved;
  const set = (k) => (e) => setDraft({ ...form, [k]: e.target.value });
  const dirty = ["customer_name", "phone", "email", "address"].some((k) => (me[k] || "") !== form[k]);

  const save = async (e) => {
    e.preventDefault();
    setError("");
    try {
      setBusy(true);
      await api.put("/me", form);
      toast.success("Profile saved.");
      sessionStorage.setItem("user", JSON.stringify({ ...JSON.parse(sessionStorage.getItem("user")), name: form.customer_name }));
      setDraft(null);
      refreshMe();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const changePw = async (e) => {
    e.preventDefault();
    setPwError("");
    try {
      await api.put("/me/password", pw);
      toast.success("Password changed.");
      setPw({ current_password: "", new_password: "" });
    } catch (err) {
      setPwError(errorText(err));
    }
  };

  return (
    <>
      <div className="shop-title"><h1>Profile</h1><p>Your details and sign-in.</p></div>

      <div className="profile-grid">
        <section className="panel profile-card">
          <Avatar name={me.customer_name} size={72} />
          <h3>{me.customer_name}</h3>
          <p className="muted">@{me.username}</p>
          <dl className="stat-list">
            <div><dt>Orders</dt><dd>{num(me.order_count)}</dd></div>
            <div><dt>Spent</dt><dd>{money(me.total_spent)}</dd></div>
            <div><dt>Points</dt><dd>{num(me.reward_points)}</dd></div>
          </dl>
          <p className="muted small-text">Customer since {fmtDate(me.created_at)}</p>
        </section>

        <div className="stack">
          <form className="panel" onSubmit={save} noValidate>
            <h3>Your details</h3>
            <label className="field">Full name<input value={form.customer_name} onChange={set("customer_name")} /></label>
            <div className="field-row">
              <label className="field">Phone<input value={form.phone} onChange={set("phone")} inputMode="tel" /></label>
              <label className="field">Email<input type="email" value={form.email} onChange={set("email")} /></label>
            </div>
            <label className="field">Address<input value={form.address} onChange={set("address")} /></label>
            {error && <div className="form-error" role="alert"><Icon name="alert" size={18} />{error}</div>}
            <button className="btn primary" disabled={!dirty || busy}>Save changes</button>
          </form>

          <form className="panel" onSubmit={changePw} noValidate>
            <h3>Change password</h3>
            <div className="field-row">
              <label className="field">Current password<input type="password" autoComplete="current-password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} /></label>
              <label className="field">New password<input type="password" autoComplete="new-password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} placeholder="6+ characters" /></label>
            </div>
            {pwError && <div className="form-error" role="alert"><Icon name="alert" size={18} />{pwError}</div>}
            <button className="btn" disabled={!pw.current_password || pw.new_password.length < 6}>Update password</button>
          </form>
        </div>
      </div>
    </>
  );
}
