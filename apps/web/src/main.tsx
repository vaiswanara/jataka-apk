import { Component, StrictMode, Suspense, type ErrorInfo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { logger } from "./lib/logger";
import App from "./App";
import "./styles.css";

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

  handleReset = () => {
    try {
      localStorage.clear();
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.getRegistrations().then((regs) => {
          regs.forEach((r) => r.unregister());
          window.location.reload();
        });
        return;
      }
    } catch {}
    window.location.reload();
  };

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
              onClick={this.handleReset}
              style={{ padding: "10px 24px", borderRadius: "8px", border: "none", background: "#d97706", color: "#ffffff", fontWeight: 700, cursor: "pointer", fontSize: "13px" }}
            >
              Reset Cache &amp; Reload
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
      <Suspense
        fallback={
          <div
            style={{
              position: "fixed",
              inset: 0,
              width: "100vw",
              height: "100vh",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              background: "#ffffff",
              color: "#1e293b",
              fontFamily:
                "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
              zIndex: 999999,
            }}
          >
            <img
              src="./logo.png"
              alt="e-Jataka"
              style={{
                width: "125px",
                height: "125px",
                objectFit: "contain",
                marginBottom: "20px",
              }}
            />
            <div
              style={{
                fontSize: "1.85rem",
                fontWeight: 800,
                letterSpacing: "0.22em",
                textTransform: "uppercase",
                color: "#1e293b",
                marginLeft: "0.22em",
              }}
            >
              e-JATAKA
            </div>
          </div>
        }
      >
        <App />
      </Suspense>
    </ErrorBoundary>
  </StrictMode>,
);
