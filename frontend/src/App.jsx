import { useCallback, useEffect, useState } from "react";
import AdminPortalPage from "./pages/AdminPortalPage";
import CustomerOrderPage from "./pages/CustomerOrderPage";

export default function App() {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = useCallback((to) => {
    if (window.location.pathname === to) return;
    window.history.pushState({}, "", to);
    setPathname(to);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  if (pathname.startsWith("/admin")) {
    return <AdminPortalPage onNavigate={navigate} />;
  }

  return <CustomerOrderPage onNavigate={navigate} />;
}
