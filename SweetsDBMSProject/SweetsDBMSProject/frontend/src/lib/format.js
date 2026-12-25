// Rs. amounts with Indian digit grouping: ₹1,50,166
export function money(n, forceDecimals) {
  const v = Number(n || 0);
  const decimals = forceDecimals ?? (Number.isInteger(v) ? 0 : 2);
  return "₹" + v.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export const num = (n) => Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });

// MySQL sends "2026-10-18 14:30:00" or "2026-10-18"
export function parseDate(s) {
  if (!s) return null;
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return new Date(s);
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function fmtDate(s) {
  const d = parseDate(s);
  if (!d || isNaN(d)) return "-";
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtShort(s) {
  const d = parseDate(s);
  if (!d || isNaN(d)) return "-";
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function fmtDateTime(s) {
  const d = parseDate(s);
  if (!d || isNaN(d)) return "-";
  const h = d.getHours();
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${fmtDate(s)}, ${((h + 11) % 12) + 1}:${mm} ${h < 12 ? "am" : "pm"}`;
}

export function timeAgo(s) {
  const d = parseDate(s);
  if (!d || isNaN(d)) return "";
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return fmtDate(s);
}

export const initials = (name = "") =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

export const cx = (...parts) => parts.filter(Boolean).join(" ");
