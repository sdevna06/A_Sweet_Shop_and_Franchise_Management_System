import { useMemo, useRef, useState } from "react";
import { fmtDate, money } from "../lib/format";

/* ---------- Area chart with hover read-out ---------- */
export function AreaChart({ data, valueKey = "sales", labelKey = "day", format = money, height = 220 }) {
  const wrap = useRef(null);
  const [hover, setHover] = useState(null);

  const W = 720, H = height, PAD = { t: 16, r: 12, b: 26, l: 12 };
  const { pts, max, area, line } = useMemo(() => {
    const values = data.map((d) => Number(d[valueKey]) || 0);
    const maxV = Math.max(...values, 1) * 1.12;
    const stepX = (W - PAD.l - PAD.r) / Math.max(data.length - 1, 1);
    const p = values.map((v, i) => [PAD.l + i * stepX, PAD.t + (1 - v / maxV) * (H - PAD.t - PAD.b)]);
    const lineD = p.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
    const areaD = `${lineD} L${p[p.length - 1]?.[0] ?? 0} ${H - PAD.b} L${p[0]?.[0] ?? 0} ${H - PAD.b} Z`;
    return { pts: p, max: maxV, area: areaD, line: lineD };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, valueKey, height]);

  const onMove = (e) => {
    const box = wrap.current.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    let best = 0;
    pts.forEach(([px], i) => { if (Math.abs(px - x) < Math.abs(pts[best][0] - x)) best = i; });
    setHover(best);
  };

  const ticks = [0.25, 0.5, 0.75].map((f) => ({ y: PAD.t + (1 - f) * (H - PAD.t - PAD.b), v: max * f }));
  const labelIdx = data.length > 1 ? [0, Math.floor(data.length / 2), data.length - 1] : [0];
  const h = hover != null ? data[hover] : null;

  return (
    <div className="chart" ref={wrap} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Sales over time">
        <defs>
          <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--rose)" stopOpacity=".28" />
            <stop offset="1" stopColor="var(--rose)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <line key={t.y} x1={PAD.l} x2={W - PAD.r} y1={t.y} y2={t.y} className="chart-grid" />
        ))}
        <path d={area} fill="url(#areaFill)" />
        <path d={line} className="chart-line" fill="none" vectorEffect="non-scaling-stroke" />
        {hover != null && (
          <>
            <line x1={pts[hover][0]} x2={pts[hover][0]} y1={PAD.t} y2={H - PAD.b} className="chart-cursor" />
            <circle cx={pts[hover][0]} cy={pts[hover][1]} r="5" className="chart-dot" />
          </>
        )}
      </svg>
      <div className="chart-axis">
        {labelIdx.map((i) => <span key={i}>{data[i] ? fmtDate(data[i][labelKey]) : ""}</span>)}
      </div>
      {h && (
        <div className="chart-tip" style={{ left: `${(pts[hover][0] / W) * 100}%` }}>
          <b>{format(h[valueKey])}</b>
          <span>{fmtDate(h[labelKey])}{h.orders != null ? ` · ${h.orders} order${h.orders === 1 ? "" : "s"}` : ""}</span>
        </div>
      )}
    </div>
  );
}

/* ---------- Horizontal bars ---------- */
export function HBars({ items, format = money, tone = "rose" }) {
  const max = Math.max(...items.map((i) => Number(i.value) || 0), 1);
  return (
    <ol className="hbars">
      {items.map((it) => (
        <li key={it.label}>
          <div className="hbar-head">
            <span className="hbar-label">{it.label}</span>
            <span className="hbar-value">{format(it.value)}</span>
          </div>
          <div className="hbar-track">
            <div className={"hbar-fill " + tone} style={{ width: `${Math.max((it.value / max) * 100, 2)}%` }} />
          </div>
          {it.sub && <div className="hbar-sub">{it.sub}</div>}
        </li>
      ))}
    </ol>
  );
}

/* ---------- Progress ring (loyalty points) ---------- */
export function Ring({ value, max, size = 150, stroke = 12, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.min(Math.max(value / max, 0), 1);
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} className="ring-bg" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2} cy={size / 2} r={r} className="ring-fg" strokeWidth={stroke} fill="none"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-centre">{children}</div>
    </div>
  );
}
