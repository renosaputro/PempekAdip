import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const TransitionContext = createContext(null);
export const useTransition = () => useContext(TransitionContext);

/**
 * Transisi halaman ringan dan instan:
 * Tidak pernah memblokir klik tombol/link.
 */
export function TransitionProvider({ children }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [progress, setProgress] = useState(0); // 0 = idle, 1 = active
  const busy = useRef(false);

  useEffect(() => {
    setProgress(1);
    window.dispatchEvent(new Event("page:enter"));
    const t = window.setTimeout(() => setProgress(0), 220);
    return () => window.clearTimeout(t);
  }, [pathname]);

  const go = useCallback(
    (to) => {
      if (to === pathname) return;
      navigate(to);
      window.scrollTo(0, 0);
    },
    [navigate, pathname]
  );

  return (
    <TransitionContext.Provider value={{ go, busy }}>
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 top-0 z-[100] h-0.5 bg-gofood transition-all duration-200 ease-out ${
          progress ? "w-full opacity-100" : "w-0 opacity-0"
        }`}
      />
      {children}
    </TransitionContext.Provider>
  );
}
