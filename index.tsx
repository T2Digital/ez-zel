import React, { ReactNode } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./styles/t2os-design-tokens.css";
// @ts-ignore
import { registerSW } from 'virtual:pwa-register';

async function purgeStaleServiceWorkerAndReload() {
  try {
    const lastHeal = Number(sessionStorage.getItem('t2_chunk_heal_ts') || '0');
    if (Date.now() - lastHeal < 15000) return;
    sessionStorage.setItem('t2_chunk_heal_ts', String(Date.now()));
    if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if ('caches' in window && caches.keys) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {}
  const u = new URL(window.location.href);
  u.searchParams.set('_v', String(Date.now()));
  window.location.replace(u.toString());
}

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    void purgeStaleServiceWorkerAndReload();
  });
}

// Register Service Worker with autoUpdate so new deploys take effect cleanly
if ('serviceWorker' in navigator) {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      updateSW(true);
    },
  });
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Root element not found");


const root = ReactDOM.createRoot(rootElement);

interface ErrorBoundaryProps {
  children?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: any;
}

// Production Error Boundary with automatic stale-chunk self-healing
class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: any): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: any) {
    const msg = String(error?.message || error || '');
    if (/dynamically imported module|Importing a module script failed|Failed to fetch|Loading chunk/i.test(msg)) {
      void purgeStaleServiceWorkerAndReload();
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            padding: "40px",
            color: "#f8fafc",
            textAlign: "center",
            background: "radial-gradient(circle at 50% 25%, #10192d 0%, #050811 70%)",
            height: "100vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "Cairo, sans-serif",
          }}
        >
          <h1 style={{ color: "#fbbf24", fontWeight: 900, fontSize: "20px" }}>✨ جاري مزامنة أحدث إصدار من T2OS...</h1>
          <p style={{ opacity: 0.7, marginTop: "10px", fontSize: "13px" }}>
            تم رصد تحديث سحابي جديد للمنصة — اضغط أدناه لفتح النسخة المحدثة فوراً
          </p>
          <button
            onClick={() => void purgeStaleServiceWorkerAndReload()}
            style={{
              marginTop: "20px",
              padding: "11px 24px",
              background: "linear-gradient(135deg, #fde68a, #f59e0b)",
              color: "#050811",
              borderRadius: "14px",
              fontWeight: 900,
              cursor: "pointer",
              border: "none",
            }}
          >
            فتح النسخة المحدثة الآن
          </button>
        </div>
      );
    }

    // Explicitly access props via any cast to resolve TypeScript error
    return (this as any).props.children;
  }
}

root.render(
  <ErrorBoundary>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </ErrorBoundary>,
);
