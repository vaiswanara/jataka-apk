import { Component, StrictMode, type ErrorInfo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import { logger } from "./lib/logger";
import App from "./App";
import "./styles.css";

const isNative = Capacitor.isNativePlatform();

if (!isNative && "serviceWorker" in navigator) {
  const workerUrl = new URL("./sw.js", window.location.href).href;
  const register = () => {
    void navigator.serviceWorker.register(workerUrl).then((reg) => {
      reg.update().catch(() => {});
    }).catch(() => {});
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}

if (isNative) {
  void CapacitorApp.addListener("backButton", ({ canGoBack }) => {
    const backEvent = new CustomEvent("ejataka:native-back", { cancelable: true });
    window.dispatchEvent(backEvent);
    if (backEvent.defaultPrevented) return;
    if (canGoBack) {
      window.history.back();
    } else {
      void CapacitorApp.minimizeApp();
    }
  });
}

window.addEventListener("vite:preloadError", (event) => {
  if (!import.meta.env.PROD || navigator.onLine === false) return;
  const retryKey = "ejataka-chunk-retry:" + window.location.pathname + window.location.search;
  try {
    if (Date.now() - Number(sessionStorage.getItem(retryKey)) < 30_000) return;
    sessionStorage.setItem(retryKey, String(Date.now()));
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
});

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
    logger.error("Crash", error.message, errorInfo.componentStack || undefined);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px", background: "#ffffff", color: "#1e293b", fontFamily: "sans-serif" }}>
          <div style={{ maxWidth: "500px", padding: "28px", borderRadius: "12px", background: "#f8fafc", border: "1px solid #e2e8f0", textAlign: "center" }}>
            <h2 style={{ color: "#d97706", margin: "0 0 12px" }}>e-Jataka</h2>
            <p style={{ margin: "0 0 16px", fontSize: "14px", color: "#64748b" }}>
              An unexpected error occurred while loading application data.
            </p>
            <div style={{ padding: "10px", background: "#f1f5f9", borderRadius: "6px", fontSize: "12px", color: "#dc2626", marginBottom: "20px", wordBreak: "break-word" }}>
              {this.state.error?.message || "Unknown error"}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{ padding: "10px 24px", borderRadius: "8px", border: "none", background: "#d97706", color: "#ffffff", fontWeight: 700, cursor: "pointer", fontSize: "13px" }}
            >
              Reload e-Jataka
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Handle PWA link capturing via Launch Queue API
if ("launchQueue" in window) {
  try {
    (window as unknown as { launchQueue: { setConsumer: (cb: (params: { targetURL?: string }) => void) => void } }).launchQueue.setConsumer((launchParams) => {
      if (!launchParams.targetURL) return;
      try {
        const targetUrl = new URL(launchParams.targetURL);
        if (targetUrl.search && targetUrl.search !== window.location.search) {
          window.location.href = launchParams.targetURL;
        }
      } catch {}
    });
  } catch {}
}

const container = document.getElementById("root");
if (!container) throw new Error("Root container #root not found");

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
