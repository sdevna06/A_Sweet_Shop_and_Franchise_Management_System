import { useCallback, useEffect, useState } from "react";
import Login from "./pages/Login";
import AdminApp from "./pages/admin/AdminApp";
import CustomerApp from "./pages/customer/CustomerApp";
import { ToastProvider, useToast } from "./components/ui";
import { useStored } from "./lib/hooks";

function readUser() {
  try {
    const saved = sessionStorage.getItem("user");
    return saved && sessionStorage.getItem("token") ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

function Root() {
  const toast = useToast();
  const [user, setUser] = useState(readUser);
  const [theme, setTheme] = useStored("sdbms.theme", () => (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light"));

  useEffect(() => {
    document.documentElement.dataset.theme = typeof theme === "string" ? theme : "light";
  }, [theme]);

  const logout = useCallback((message) => {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    window.location.hash = "";
    setUser(null);
    if (message) toast.info(message);
  }, [toast]);

  // The API tells us when the 6 hour login has run out
  useEffect(() => {
    const onExpired = () => logout("Your session ended. Please sign in again.");
    window.addEventListener("auth:expired", onExpired);
    return () => window.removeEventListener("auth:expired", onExpired);
  }, [logout]);

  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));
  const shared = { user, theme, onToggleTheme: toggleTheme, onLogout: () => logout() };

  if (!user) return <Login onLogin={setUser} theme={theme} onToggleTheme={toggleTheme} />;
  return user.role === "admin" ? <AdminApp {...shared} /> : <CustomerApp {...shared} />;
}

export default function App() {
  return (
    <ToastProvider>
      <Root />
    </ToastProvider>
  );
}
