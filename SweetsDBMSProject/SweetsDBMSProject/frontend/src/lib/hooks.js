import { useCallback, useEffect, useRef, useState } from "react";
import api, { errorText } from "./api";

// GET a url and keep { data, loading, error }. Pass url=null to skip.
// While a reload is in flight the previous data for the same url stays on screen.
export function useFetch(url, deps = []) {
  const [tick, setTick] = useState(0);
  const key = url ? `${url}#${tick}#${deps.join(",")}` : null;
  const [res, setRes] = useState({ key: null, url: null, data: null, error: "" });

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    api
      .get(url)
      .then((r) => !cancelled && setRes({ key, url, data: r.data, error: "" }))
      .catch((e) => !cancelled && setRes({ key, url, data: null, error: errorText(e) }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  if (!url) return { data: null, loading: false, error: "", reload };

  const settled = res.key === key;
  const data = res.url === url ? res.data : null;
  return {
    data,
    // Only show a loading state when there is nothing to show yet; a refresh keeps the
    // current rows (and the person's search, sort and page) on screen.
    loading: !settled && data == null,
    error: settled ? res.error : "",
    reload,
  };
}

// Keeps a value in localStorage (used for theme and last chosen store)
export function useStored(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) return JSON.parse(raw);
    } catch {
      /* fall through to the default */
    }
    return typeof initial === "function" ? initial() : initial;
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage can be blocked; the app still works */
    }
  }, [key, value]);
  return [value, setValue];
}

// Tiny hash router: "#/orders" -> "orders". Back/forward buttons and refresh just work.
export function useHashRoute(allowed, fallback) {
  const read = () => {
    const name = window.location.hash.replace(/^#\/?/, "").split("?")[0];
    return allowed.includes(name) ? name : fallback;
  };
  const [route, setRoute] = useState(read);

  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed.join(",")]);

  const go = useCallback((name) => {
    window.location.hash = "/" + name;
  }, []);

  return [route, go];
}

export function useDebounced(value, ms = 200) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

// Close something when Escape is pressed
export function useEscape(handler) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && ref.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
