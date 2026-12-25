/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";
import { cx, fmtDate, fmtDateTime, money, num } from "../lib/format";
import { useDebounced, useEscape } from "../lib/hooks";

/* =========================================================
   Toasts - small confirmations that fade by themselves
========================================================= */
const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => setItems((list) => list.filter((t) => t.id !== id)), []);

  const push = useCallback((tone, text) => {
    const id = ++idRef.current;
    setItems((list) => [...list.slice(-3), { id, tone, text }]);
    setTimeout(() => dismiss(id), tone === "error" ? 6000 : 3800);
  }, [dismiss]);

  const api = useMemo(() => ({
    success: (t) => push("success", t),
    error: (t) => push("error", t),
    info: (t) => push("info", t),
  }), [push]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={"toast " + t.tone}>
            <Icon name={t.tone === "error" ? "alert" : "check"} size={18} />
            <span>{t.text}</span>
            <button className="icon-btn" onClick={() => dismiss(t.id)} aria-label="Dismiss"><Icon name="x" size={16} /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/* =========================================================
   Modal / side drawer
========================================================= */
export function Modal({ title, onClose, children, footer, size = "md", side = false }) {
  const panel = useRef(null);
  useEscape(onClose);

  useEffect(() => {
    const prev = document.activeElement;
    const first = panel.current?.querySelector("input, select, textarea, [data-autofocus]");
    (first || panel.current)?.focus();
    document.body.classList.add("no-scroll");
    return () => {
      document.body.classList.remove("no-scroll");
      prev?.focus?.();
    };
  }, []);

  return (
    <div className={cx("overlay", side && "overlay-side")} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panel}
        tabIndex={-1}
        className={cx("modal", `modal-${size}`, side && "drawer")}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>
  );
}

export function ConfirmModal({ title, message, confirmText = "Confirm", onConfirm, onClose, danger }) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className={cx("btn", danger ? "danger" : "primary")} onClick={onConfirm}>{confirmText}</button>
        </>
      }
    >
      <p className="muted">{message}</p>
    </Modal>
  );
}

/* =========================================================
   Small pieces
========================================================= */
export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-header">
      <div>
        <h2>{title}</h2>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function Badge({ tone = "neutral", children }) {
  return <span className={"badge " + tone}>{children}</span>;
}

const STATUS_TONE = { Delivered: "good", "In Transit": "warn", Pending: "info", EARN: "good", REDEEM: "rose" };
export function StatusBadge({ status }) {
  const label = status === "EARN" ? "Earned" : status === "REDEEM" ? "Redeemed" : status;
  return <Badge tone={STATUS_TONE[status] || "neutral"}>{label}</Badge>;
}

export function Stepper({ value, onChange, min = 0, max = 999, label = "Quantity" }) {
  const set = (v) => onChange(Math.min(Math.max(v, min), max));
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => set(value - 1)} disabled={value <= min} aria-label="Decrease"><Icon name="minus" size={16} /></button>
      <input
        type="number" value={value} min={min} max={max} aria-label={label}
        onChange={(e) => set(Math.floor(Number(e.target.value) || min))}
      />
      <button type="button" onClick={() => set(value + 1)} disabled={value >= max} aria-label="Increase"><Icon name="plus" size={16} /></button>
    </div>
  );
}

export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="segmented" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value} role="tab" type="button"
          aria-selected={value === o.value}
          className={value === o.value ? "on" : ""}
          onClick={() => onChange(o.value)}
        >
          {o.icon && <Icon name={o.icon} size={16} />}{o.label}
        </button>
      ))}
    </div>
  );
}

export function Chips({ options, value, onChange }) {
  return (
    <div className="chips" role="group">
      {options.map((o) => (
        <button
          key={o.value} type="button"
          className={cx("chip", value === o.value && "on")}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}{o.count != null && <em>{o.count}</em>}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder = "Search", inputRef }) {
  return (
    <label className="searchbox">
      <Icon name="search" size={18} />
      <input ref={inputRef} type="search" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} aria-label={placeholder} />
    </label>
  );
}

export function Avatar({ name = "", size = 36 }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: `hsl(${hash} 55% 88%)`, color: `hsl(${hash} 55% 26%)` }}>
      {initials || "?"}
    </span>
  );
}

export function Skeleton({ lines = 5 }) {
  return (
    <div className="skeleton" aria-busy="true" aria-label="Loading">
      {Array.from({ length: lines }).map((_, i) => <div key={i} className="sk-line" style={{ width: `${95 - (i % 3) * 12}%` }} />)}
    </div>
  );
}

export function EmptyState({ title, text, action }) {
  return (
    <div className="empty">
      <Icon name="box" size={34} />
      <b>{title}</b>
      {text && <p className="muted">{text}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="error-box" role="alert">
      <Icon name="alert" />
      <span>{message}</span>
      {onRetry && <button className="btn small" onClick={onRetry}>Try again</button>}
    </div>
  );
}

/* Wraps a page that loads data: shows skeleton / error / content */
export function Async({ loading, error, onRetry, children, lines }) {
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (loading) return <Skeleton lines={lines} />;
  return children;
}

/* =========================================================
   Data table: search, sort, paging, CSV export
   columns: [{ key, label, render?(row), type?: "money"|"date"|"datetime"|"number", align?, sortValue?(row), csv?(row) }]
========================================================= */
function cellText(col, row) {
  const v = row[col.key];
  if (col.type === "money") return money(v);
  if (col.type === "date") return fmtDate(v);
  if (col.type === "datetime") return fmtDateTime(v);
  if (col.type === "number") return num(v);
  return v == null || v === "" ? "-" : String(v);
}

function toCsv(columns, rows) {
  const esc = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const head = columns.map((c) => esc(c.label)).join(",");
  const body = rows.map((r) =>
    columns.map((c) => esc(c.csv ? c.csv(r) : r[c.key] ?? "")).join(",")
  );
  return [head, ...body].join("\r\n");
}

export function DataTable({
  columns, rows, rowKey, searchPlaceholder = "Search", searchable = true,
  pageSize = 12, initialSort, onRowClick, rowActions, exportName, toolbar, emptyTitle = "Nothing here yet",
  emptyText, rowClass,
}) {
  const [query, setQuery] = useState("");
  const q = useDebounced(query, 150).trim().toLowerCase();
  const [sort, setSort] = useState(initialSort || null);   // { key, dir }
  const resetKey = `${q}|${sort?.key}|${sort?.dir}`;     // a new search or sort goes back to page 1
  const [pg, setPg] = useState({ n: 1, key: resetKey });
  const page = pg.key === resetKey ? pg.n : 1;
  const setPage = (n) => setPg({ n, key: resetKey });

  const filtered = useMemo(() => {
    if (!q) return rows;
    return rows.filter((r) =>
      columns.some((c) => cellText(c, r).toLowerCase().includes(q) || String(r[c.key] ?? "").toLowerCase().includes(q))
    );
  }, [rows, columns, q]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return filtered;
    const val = (r) => (col.sortValue ? col.sortValue(r) : r[col.key]);
    const copy = [...filtered];
    copy.sort((a, b) => {
      const x = val(a), y = val(b);
      if (x == null) return 1;
      if (y == null) return -1;
      const res = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
      return sort.dir === "asc" ? res : -res;
    });
    return copy;
  }, [filtered, sort, columns]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const current = Math.min(page, pages);
  const slice = sorted.slice((current - 1) * pageSize, current * pageSize);

  const toggleSort = (key) =>
    setSort((s) => (s?.key === key ? (s.dir === "asc" ? { key, dir: "desc" } : null) : { key, dir: "asc" }));

  const exportCsv = () => {
    const blob = new Blob(["\ufeff" + toCsv(columns, sorted)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${exportName || "export"}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="table-wrap">
      {(searchable || toolbar || exportName) && (
        <div className="table-toolbar">
          {searchable && <SearchBox value={query} onChange={setQuery} placeholder={searchPlaceholder} />}
          <div className="toolbar-extra">{toolbar}</div>
          {exportName && (
            <button className="btn ghost small" onClick={exportCsv} disabled={!sorted.length} title="Download the filtered rows as a CSV file">
              <Icon name="download" size={16} /> Export
            </button>
          )}
        </div>
      )}

      {sorted.length === 0 ? (
        <EmptyState
          title={q ? "No matches" : emptyTitle}
          text={q ? `Nothing matches "${query}". Try a different word.` : emptyText}
          action={q ? <button className="btn small" onClick={() => setQuery("")}>Clear search</button> : null}
        />
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                {columns.map((c) => {
                  const active = sort?.key === c.key;
                  const sortable = c.sortable !== false;
                  return (
                    <th key={c.key} className={cx(c.align, c.type === "money" && "right", c.type === "number" && "right")}
                        aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                      {sortable ? (
                        <button className={cx("th-btn", active && "on")} onClick={() => toggleSort(c.key)}>
                          {c.label}<span className="arrow" aria-hidden>{active ? (sort.dir === "asc" ? "▲" : "▼") : "↕"}</span>
                        </button>
                      ) : c.label}
                    </th>
                  );
                })}
                {rowActions && <th className="right">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {slice.map((r, i) => (
                <tr
                  key={rowKey ? r[rowKey] : i}
                  className={cx(onRowClick && "clickable", rowClass?.(r))}
                  onClick={onRowClick ? () => onRowClick(r) : undefined}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={cx(c.align, (c.type === "money" || c.type === "number") && "right num")}>
                      {c.render ? c.render(r) : cellText(c, r)}
                    </td>
                  ))}
                  {rowActions && (
                    <td className="right actions" onClick={(e) => e.stopPropagation()}>{rowActions(r)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sorted.length > 0 && (
        <div className="table-foot">
          <span className="muted">
            {sorted.length === rows.length
              ? `${num(rows.length)} ${rows.length === 1 ? "row" : "rows"}`
              : `${num(sorted.length)} of ${num(rows.length)} rows`}
          </span>
          {pages > 1 && (
            <div className="pager">
              <button className="btn ghost small" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
              <span>Page {current} of {pages}</span>
              <button className="btn ghost small" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
