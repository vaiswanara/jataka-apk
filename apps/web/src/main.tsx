import { Component, lazy, StrictMode, Suspense, type ErrorInfo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

// Load the application after React has mounted. If an older mobile browser
// cannot parse/instantiate the calculation engine's WASM module, the error
// boundary below can show the failure instead of leaving a blank page.
const App = lazy(() => import("./App"));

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
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px", background: "#121316", color: "#f3f4f6", fontFamily: "sans-serif" }}>
          <div style={{ maxWidth: "500px", padding: "28px", borderRadius: "12px", background: "#1b1c22", border: "1px solid #333", textAlign: "center" }}>
            <h2 style={{ color: "#e6a12b", margin: "0 0 12px" }}>e-Muhurtha</h2>
            <p style={{ margin: "0 0 16px", fontSize: "14px", color: "#aaa" }}>
              An unexpected error occurred while loading application data.
            </p>
            <div style={{ padding: "10px", background: "#0d0d10", borderRadius: "6px", fontSize: "12px", color: "#ff6b6b", marginBottom: "20px", wordBreak: "break-word" }}>
              {this.state.error?.message || "Unknown error"}
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              style={{ padding: "10px 24px", borderRadius: "8px", border: "none", background: "#e6a12b", color: "#000", fontWeight: 700, cursor: "pointer", fontSize: "13px" }}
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

const container = document.getElementById("root");
if (!container) throw new Error("Root container #root not found");

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <Suspense fallback={<div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#121316", color: "#f3f4f6", fontFamily: "sans-serif" }}>Loading e-Muhurtha…</div>}>
        <App />
      </Suspense>
    </ErrorBoundary>
  </StrictMode>,
);
