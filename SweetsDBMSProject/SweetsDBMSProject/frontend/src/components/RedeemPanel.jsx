import { useState } from "react";
import api, { errorText } from "../lib/api";
import { money, num } from "../lib/format";
import { Stepper, useToast } from "./ui";
import Icon from "./Icon";

// Rule: 100 points = ₹10 cashback. Used by customers (own points) and admins (any customer).
export default function RedeemPanel({ balance, franchises, defaultFranchiseId, customerId, onRedeemed }) {
  const toast = useToast();
  const blocks = Math.floor(balance / 100);
  const [n, setN] = useState(1);
  const [franchiseId, setFranchiseId] = useState(defaultFranchiseId || "");
  const [busy, setBusy] = useState(false);

  if (blocks < 1) {
    return (
      <div className="redeem muted">
        <Icon name="coins" size={22} />
        <span>You need 100 points to redeem. {100 - balance} more to go. That is about {money((100 - balance) * 10)} of spending.</span>
      </div>
    );
  }

  const count = Math.min(n, blocks);
  const submit = async () => {
    if (!franchiseId) return toast.error("Choose the branch where you are redeeming.");
    try {
      setBusy(true);
      const body = { franchise_id: Number(franchiseId), points: count * 100 };
      if (customerId) body.customer_id = customerId;
      const { data } = await api.post("/rewards/redeem", body);
      toast.success(`Redeemed ${num(data.points_redeemed)} points for ${money(data.cashback_amount)} cashback.`);
      setN(1);
      onRedeemed?.(data);
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="redeem">
      <div className="redeem-row">
        <div>
          <b>Redeem for cashback</b>
          <span className="muted">Every 100 points is ₹10 off.</span>
        </div>
        <Stepper value={count} onChange={setN} min={1} max={blocks} label="Blocks of 100 points" />
      </div>
      <div className="redeem-row">
        <label className="field inline">At branch
          <select value={franchiseId} onChange={(e) => setFranchiseId(e.target.value)}>
            <option value="">Choose a branch</option>
            {franchises.map((f) => <option key={f.franchise_id} value={f.franchise_id}>{f.franchise_name}, {f.city}</option>)}
          </select>
        </label>
        <button className="btn primary" onClick={submit} disabled={busy}>
          Redeem {num(count * 100)} points for {money(count * 10)}
        </button>
      </div>
    </div>
  );
}
