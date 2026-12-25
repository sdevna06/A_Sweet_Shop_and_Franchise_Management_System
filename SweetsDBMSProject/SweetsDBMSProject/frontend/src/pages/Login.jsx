import { useState } from "react";
import api, { errorText } from "../lib/api";
import SweetArt from "../components/SweetArt";
import { CATEGORY_NAMES } from "../components/sweetStyles";
import Icon from "../components/Icon";
import { Segmented } from "../components/ui";
import Logo from "../components/Logo";

const DEMO = {
  customer: { username: "anjali.reddy", password: "sweet123" },
  admin: { username: "admin", password: "admin123" },
};

export default function Login({ onLogin, theme, onToggleTheme }) {
  const [portal, setPortal] = useState("customer");   // which door the person is using
  const [mode, setMode] = useState("signin");         // signin | signup (customers only)
  const [form, setForm] = useState({ username: "", password: "", customer_name: "", phone: "", email: "", address: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const signingUp = portal === "customer" && mode === "signup";

  const chooseDemo = () => {
    setForm((f) => ({ ...f, ...DEMO[portal] }));
    setError("");
  };

  const finish = (data) => {
    sessionStorage.setItem("token", data.token);
    sessionStorage.setItem("user", JSON.stringify(data.user));
    onLogin(data.user);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.username.trim() || !form.password) {
      setError("Enter your username and password.");
      return;
    }
    if (signingUp && form.customer_name.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }

    try {
      setBusy(true);
      if (signingUp) {
        const { data } = await api.post("/register", {
          customer_name: form.customer_name, username: form.username, password: form.password,
          phone: form.phone, email: form.email, address: form.address,
        });
        finish(data);
        return;
      }

      const { data } = await api.post("/login", { username: form.username, password: form.password });

      // Stop people signing in through the wrong door, with a clear way out
      if (portal === "admin" && data.user.role !== "admin") {
        setError("That is a customer account. Choose Customer above to sign in.");
        return;
      }
      if (portal === "customer" && data.user.role === "admin") {
        setError("That is an admin account. Choose Admin above to sign in.");
        return;
      }
      finish(data);
    } catch (err) {
      setError(errorText(err, "Could not sign you in."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <aside className="login-hero" aria-hidden="true">
        <Logo light />
        <h1>Fresh from the kadhai to every counter.</h1>
        <p>Eight branches, sixty sweets, one place to order them and keep the shelves full.</p>
        <div className="tray">
          {CATEGORY_NAMES.map((c, i) => (
            <div className="tray-slot" key={c} style={{ "--i": i }}>
              <SweetArt category={c} id={i} size={84} />
            </div>
          ))}
        </div>
      </aside>

      <main className="login-panel">
        <button className="icon-btn login-theme" onClick={onToggleTheme} aria-label="Switch light or dark theme">
          <Icon name={theme === "dark" ? "sun" : "moon"} />
        </button>

        <div className="login-card">
          <div className="login-brand-mobile"><Logo /></div>
          <h2>{signingUp ? "Create your account" : "Welcome back"}</h2>
          <p className="muted">
            {signingUp
              ? "Order from your nearest branch and earn a reward point for every ₹10."
              : portal === "admin"
                ? "Sign in to manage branches, stock and orders."
                : "Sign in to order sweets and see your reward points."}
          </p>

          <Segmented
            label="Sign in as"
            value={portal}
            onChange={(v) => { setPortal(v); setMode("signin"); setError(""); }}
            options={[
              { value: "customer", label: "Customer", icon: "user" },
              { value: "admin", label: "Admin", icon: "store" },
            ]}
          />

          <form onSubmit={submit} noValidate>
            {signingUp && (
              <label className="field">Full name
                <input value={form.customer_name} onChange={set("customer_name")} autoComplete="name" placeholder="Anjali Reddy" />
              </label>
            )}

            <label className="field">Username
              <input value={form.username} onChange={set("username")} autoComplete="username" autoCapitalize="none"
                     placeholder={portal === "admin" ? "admin" : "first.last"} />
            </label>

            <label className="field">Password
              <span className="input-with-btn">
                <input type={showPw ? "text" : "password"} value={form.password} onChange={set("password")}
                       autoComplete={signingUp ? "new-password" : "current-password"}
                       placeholder={signingUp ? "At least 6 characters" : "Your password"} />
                <button type="button" className="link-btn" onClick={() => setShowPw((s) => !s)}>{showPw ? "Hide" : "Show"}</button>
              </span>
            </label>

            {signingUp && (
              <>
                <div className="field-row">
                  <label className="field">Phone <span className="optional">optional</span>
                    <input value={form.phone} onChange={set("phone")} inputMode="tel" autoComplete="tel" placeholder="98xxxxxxxx" />
                  </label>
                  <label className="field">Email <span className="optional">optional</span>
                    <input value={form.email} onChange={set("email")} type="email" autoComplete="email" placeholder="you@example.com" />
                  </label>
                </div>
                <label className="field">Address <span className="optional">optional</span>
                  <input value={form.address} onChange={set("address")} autoComplete="street-address" placeholder="Street, area, city" />
                </label>
              </>
            )}

            {error && <div className="form-error" role="alert"><Icon name="alert" size={18} />{error}</div>}

            <button className="btn primary block" disabled={busy}>
              {busy ? "One moment..." : signingUp ? "Create account" : "Sign in"}
            </button>
          </form>

          <div className="login-links">
            {portal === "customer" && (
              <button className="link-btn" type="button" onClick={() => { setMode(signingUp ? "signin" : "signup"); setError(""); }}>
                {signingUp ? "I already have an account" : "New here? Create an account"}
              </button>
            )}
            {!signingUp && (
              <button className="link-btn" type="button" onClick={chooseDemo}>
                Fill the demo {portal} login
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
