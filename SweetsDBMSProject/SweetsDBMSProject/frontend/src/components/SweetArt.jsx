// Every category gets its own drawn shape + colours, so the catalogue looks
// designed without needing photos. Variants are picked from the sweet's id.

import { STYLES } from "./sweetStyles";

const FALLBACK = STYLES["Gift Boxes"];

function Shape({ category, fg, acc }) {
  switch (category) {
    case "Laddu":
      return (<>
        <circle cx="32" cy="33" r="19" fill={fg} />
        <path d="M19 26a16 16 0 0 1 14-9" stroke="#fff" strokeOpacity=".45" strokeWidth="3" strokeLinecap="round" fill="none" />
        {[[26,30],[38,27],[34,38],[24,40],[41,36],[31,24]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="1.7" fill={acc} />)}
      </>);
    case "Barfi":
      return (<>
        <path d="M32 9L55 32 32 55 9 32z" fill={fg} />
        <path d="M32 17L47 32 32 47 17 32z" fill="#fff" fillOpacity=".18" />
        <path d="M22 22l6-6" stroke="#fff" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" />
        <circle cx="32" cy="32" r="2.4" fill={acc} /><circle cx="41" cy="32" r="1.6" fill={acc} /><circle cx="23" cy="32" r="1.6" fill={acc} />
      </>);
    case "Milk Sweets":
      return (<>
        <ellipse cx="32" cy="38" rx="22" ry="8" fill={acc} fillOpacity=".35" />
        <ellipse cx="32" cy="32" rx="22" ry="13" fill={fg} />
        <ellipse cx="32" cy="31" rx="10" ry="5.5" fill={acc} fillOpacity=".35" />
        <path d="M27 29l4-3 5 3-4 2z" fill="#7BA146" />
      </>);
    case "Syrup Sweets":
      return (<>
        <ellipse cx="32" cy="48" rx="21" ry="6" fill={acc} fillOpacity=".55" />
        <circle cx="32" cy="32" r="17" fill={fg} />
        <ellipse cx="26" cy="25" rx="6" ry="3.6" fill="#fff" fillOpacity=".4" transform="rotate(-30 26 25)" />
      </>);
    case "Fried & Jalebi":
      return <path d="M32 32a3 3 0 0 1 6 0a8 8 0 0 1 -16 0a13 13 0 0 1 26 0a18 18 0 0 1 -36 0" stroke={fg} strokeWidth="5" strokeLinecap="round" fill="none" />;
    case "Halwa":
      return (<>
        <ellipse cx="32" cy="29" rx="17" ry="10" fill={fg} />
        {[[26,26],[34,24],[39,29],[30,31]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="1.8" fill={acc} />)}
        <path d="M10 33H54A22 19 0 0 1 10 33Z" fill={acc} fillOpacity=".85" />
        <path d="M10 33H54" stroke="#fff" strokeOpacity=".5" strokeWidth="2" />
      </>);
    case "Bengali Sweets":
      return (<>
        <circle cx="32" cy="32" r="19" fill={fg} stroke={acc} strokeWidth="2" />
        {Array.from({ length: 10 }).map((_, i) => {
          const a = (i / 10) * Math.PI * 2;
          return <circle key={i} cx={32 + Math.cos(a) * 15} cy={32 + Math.sin(a) * 15} r="1.6" fill={acc} />;
        })}
        <circle cx="32" cy="32" r="6" fill="none" stroke={acc} strokeWidth="2" />
        <circle cx="32" cy="32" r="2" fill="#7BA146" />
      </>);
    case "South Indian":
      return (<>
        {[[12,12],[34,12],[12,34],[34,34]].map(([x,y],i)=><rect key={i} x={x} y={y} width="18" height="18" rx="4" fill={fg} />)}
        <path d="M15 17h8" stroke="#fff" strokeOpacity=".6" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M37 39h8" stroke={acc} strokeOpacity=".5" strokeWidth="2.5" strokeLinecap="round" />
      </>);
    case "Dry Fruit":
      return (<>
        {[[-28, 22, 31], [18, 42, 29], [64, 40, 43]].map(([r, x, y], i) => (
          <g key={i} transform={`rotate(${r} ${x} ${y})`}>
            <ellipse cx={x} cy={y} rx="8.5" ry="14" fill={fg} />
            <path d={`M${x} ${y - 10}V${y + 10}`} stroke={acc} strokeOpacity=".5" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        ))}
      </>);
    case "Gift Boxes":
      return (<>
        <rect x="12" y="28" width="40" height="26" rx="3" fill={fg} />
        <rect x="9" y="21" width="46" height="11" rx="3" fill={fg} stroke="#fff" strokeOpacity=".25" />
        <rect x="29" y="21" width="6" height="33" fill={acc} />
        <path d="M32 21c-8-1-10-9-5-9s5 9 5 9zM32 21c8-1 10-9 5-9s-5 9-5 9z" fill={acc} />
      </>);
    default:
      return <circle cx="32" cy="32" r="16" fill={fg} />;
  }
}

// Nudge a hex colour lighter (+) or darker (-) so sweets of one category are not clones
function shade(hex, pct) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c) => Math.round(pct >= 0 ? c + (255 - c) * (pct / 100) : c * (1 + pct / 100));
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
const SHADES = [0, -14, 9, -24, 16];

export default function SweetArt({ category, id = 0, size = 64, rounded = true, className = "" }) {
  const style = STYLES[category] || FALLBACK;
  const n = Math.abs(Number(id)) || 0;
  const base = style.fg[n % style.fg.length];
  const fg = category === "Bengali Sweets" ? base : shade(base, SHADES[(n * 3 + 1) % SHADES.length]);
  const tilt = ((n * 53) % 31) - 15;      // each piece sits at its own angle
  return (
    <svg
      className={"sweet-art " + className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={category || "Sweet"}
      style={{ borderRadius: rounded ? Math.round(size * 0.22) : 0 }}
    >
      <rect width="64" height="64" fill={style.bg} />
      <g transform={`rotate(${category === "Gift Boxes" ? Math.round(tilt / 3) : tilt} 32 32)`}>
        <Shape category={category} fg={fg} acc={style.acc} />
      </g>
    </svg>
  );
}
