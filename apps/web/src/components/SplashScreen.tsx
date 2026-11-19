import { useState, useEffect } from "react";
import "../styles/splash.css";

interface SplashScreenProps {
  duration?: number; // Duration in milliseconds (default 3000ms = 3s)
  onFinish?: () => void;
}

export default function SplashScreen({
  duration = 3000,
  onFinish,
}: SplashScreenProps) {
  const [fading, setFading] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    // Start smooth fade-out 400ms before duration ends
    const fadeTimer = setTimeout(() => {
      setFading(true);
    }, Math.max(0, duration - 400));

    // Completely unmount splash after duration
    const endTimer = setTimeout(() => {
      setVisible(false);
      onFinish?.();
    }, duration);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(endTimer);
    };
  }, [duration, onFinish]);

  if (!visible) return null;

  return (
    <div
      className={`app-splash-screen ${fading ? "splash-fade-out" : ""}`}
      role="dialog"
      aria-label="e-Jataka Splash Screen"
      aria-hidden={fading}
    >
      <div className="splash-content">
        <div className="splash-logo-container">
          <img
            src="./logo.png"
            alt="e-Jataka Logo"
            className="splash-logo-img"
          />
        </div>
        <h1 className="splash-brand-title">e-JATAKA</h1>
      </div>
    </div>
  );
}
