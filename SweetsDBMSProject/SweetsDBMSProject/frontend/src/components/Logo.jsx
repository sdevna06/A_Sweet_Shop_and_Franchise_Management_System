export default function Logo({ light = false, compact = false }) {
  return (
    <span className={"logo" + (light ? " light" : "")}>
      <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="var(--rose)" />
        <circle cx="32" cy="32" r="14" fill="#F2A20C" />
        <path d="M32 18A14 14 0 0 1 46 32" stroke="#FFE7A8" strokeWidth="3" fill="none" strokeLinecap="round" />
        <circle cx="27" cy="29" r="2" fill="#B26A00" /><circle cx="36" cy="27" r="2" fill="#B26A00" />
        <circle cx="33" cy="36" r="2" fill="#B26A00" /><circle cx="26" cy="37" r="1.6" fill="#B26A00" />
      </svg>
      {!compact && <span className="logo-word">Sweets DBMS</span>}
    </span>
  );
}
