import { useState, useEffect, useCallback } from "react";

// Check if running as an installed PWA (Standalone mode)
export function isRunningStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
    document.referrer.includes("android-app://")
  );
}

// Check if running on iOS
export function isIOSDevice(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
}

const STORAGE_KEY_DISMISSED = "ejataka_pwa_install_dismissed";
const DISMISS_COOLDOWN_MS = 2 * 24 * 60 * 60 * 1000; // 2 days

export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  const openPrompt = useCallback(() => {
    setIsOpen(true);
  }, []);

  const closePrompt = useCallback(() => {
    setIsOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY_DISMISSED, Date.now().toString());
    } catch {}
  }, []);

  useEffect(() => {
    const standalone = isRunningStandalone();
    setIsStandalone(standalone);
    if (standalone) return; // Already installed, no prompt needed

    const ios = isIOSDevice();
    setIsIOS(ios);

    // Listen for custom event triggered from Sidebar or menu
    const handleManualTrigger = () => {
      setIsOpen(true);
    };
    window.addEventListener("ejataka-trigger-install", handleManualTrigger);

    // Check if dismissed recently
    let shouldAutoPrompt = true;
    try {
      const lastDismissed = localStorage.getItem(STORAGE_KEY_DISMISSED);
      if (lastDismissed && Date.now() - Number(lastDismissed) < DISMISS_COOLDOWN_MS) {
        shouldAutoPrompt = false;
      }
    } catch {}

    // Android / Chromium beforeinstallprompt handler
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      if (shouldAutoPrompt) {
        // Show after a gentle 1.2s delay so user sees the app first
        const timer = setTimeout(() => {
          setIsOpen(true);
        }, 1200);
        return () => clearTimeout(timer);
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    // On iOS Safari, auto prompt after delay if not dismissed
    if (ios && shouldAutoPrompt) {
      const timer = setTimeout(() => {
        setIsOpen(true);
      }, 1500);
      return () => {
        clearTimeout(timer);
        window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
        window.removeEventListener("ejataka-trigger-install", handleManualTrigger);
      };
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("ejataka-trigger-install", handleManualTrigger);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === "accepted") {
          setDeferredPrompt(null);
          setIsOpen(false);
        }
      } catch (err) {
        console.warn("PWA install error:", err);
      }
    } else if (isIOS) {
      // For iOS, the modal provides step-by-step guidance
    } else {
      // Fallback instruction for browsers where prompt was already dismissed
      alert("To install e-Jataka: Tap your browser's menu (⋮) and select 'Install app' or 'Add to Home screen'.");
      closePrompt();
    }
  };

  if (isStandalone || !isOpen) return null;

  return (
    <div className="pwa-install-backdrop" onClick={closePrompt} role="dialog" aria-modal="true">
      <div className="pwa-install-modal" onClick={(e) => e.stopPropagation()}>
        {/* Close Icon Button */}
        <button
          type="button"
          className="pwa-close-btn"
          onClick={closePrompt}
          aria-label="Close install prompt"
        >
          ✕
        </button>

        {/* Header with App Logo */}
        <div className="pwa-header">
          <img src="./logo.png" alt="e-Jataka App Logo" className="pwa-logo" />
          <div className="pwa-title-wrap">
            <h3 className="pwa-title">Install e-Jataka</h3>
            <p className="pwa-subtitle">e-jataka.pages.dev</p>
          </div>
        </div>

        {/* Benefits list */}
        <div className="pwa-benefits">
          <div className="pwa-benefit-item">
            <span className="pwa-benefit-icon">⚡</span>
            <span>Works 100% offline without internet</span>
          </div>
          <div className="pwa-benefit-item">
            <span className="pwa-benefit-icon">📱</span>
            <span>Fast, full-screen native app experience</span>
          </div>
          <div className="pwa-benefit-item">
            <span className="pwa-benefit-icon">🔒</span>
            <span>Zero latency, private on-device Vedic calculations</span>
          </div>
        </div>

        {/* iOS Specific Instructions */}
        {isIOS ? (
          <div className="pwa-ios-instructions">
            <div className="pwa-ios-step">
              <span className="pwa-step-num">1</span>
              <span>
                Tap the <strong>Share</strong> button{" "}
                <svg className="pwa-inline-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8" />
                  <polyline points="16 6 12 2 8 6" />
                  <line x1="12" y1="2" x2="12" y2="15" />
                </svg>{" "}
                in Safari.
              </span>
            </div>
            <div className="pwa-ios-step">
              <span className="pwa-step-num">2</span>
              <span>
                Scroll down and select <strong>&quot;Add to Home Screen&quot;</strong> ➕.
              </span>
            </div>
            <div className="pwa-actions">
              <button type="button" className="pwa-install-btn" onClick={closePrompt}>
                Got It
              </button>
            </div>
          </div>
        ) : (
          /* Android / Desktop Install Actions */
          <div className="pwa-actions">
            <button type="button" className="pwa-install-btn" onClick={handleInstallClick}>
              Install App
            </button>
            <button type="button" className="pwa-dismiss-btn" onClick={closePrompt}>
              Not Now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
