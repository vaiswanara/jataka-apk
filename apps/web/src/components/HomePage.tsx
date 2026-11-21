import { useState, useEffect } from "react";
import { type AppPageId } from "./Sidebar";
import { subscribeToAppUpdate, applyAppUpdate, checkForAppUpdate } from "../lib/appUpdate";
import { logger } from "../lib/logger";
import "../styles/homePage.css";

interface HomePageProps {
  theme?: "light" | "dark";
  onNavigatePage: (pageId: AppPageId) => void;
  onOpenSidebar?: () => void;
}

interface HomeIconItemConfig {
  id: string;
  title: string;
  icon: string | React.ReactNode;
  action: () => void;
}

export default function HomePage({
  theme = "light",
  onNavigatePage,
}: HomePageProps) {
  const [hasUpdate, setHasUpdate] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToAppUpdate((available) => {
      setHasUpdate(available);
    });
    void checkForAppUpdate();
    return unsubscribe;
  }, []);

  const handleApplyUpdate = async () => {
    setIsUpdating(true);
    await applyAppUpdate();
  };

  const handleHardRefresh = () => {
    logger.activity("System", "User triggered hard refresh from Home screen");
    try {
      if ("caches" in window) {
        caches.keys().then((names) => {
          names.forEach((name) => caches.delete(name));
        });
      }
    } catch { }
    setTimeout(() => {
      window.location.reload();
    }, 150);
  };

  // 12 Items for a 3 x 4 clean grid layout
  const items: HomeIconItemConfig[] = [
    {
      id: "jataka",
      title: "Jataka",
      icon: "📜",
      action: () => onNavigatePage("jataka"),
    },
    {
      id: "matching",
      title: "Match",
      icon: "💞",
      action: () => onNavigatePage("matching"),
    },
    {
      id: "profiles",
      title: "Profiles",
      icon: "👥",
      action: () => onNavigatePage("profiles"),
    },
    {
      id: "sankalpa",
      title: "Sankalpa",
      icon: "☀️",
      action: () => onNavigatePage("sankalpa"),
    },
    {
      id: "panchanga",
      title: "Daily Panchanga",
      icon: "🗓️",
      action: () => onNavigatePage("panchanga"),
    },
    {
      id: "finder",
      title: "Muhurtha",
      icon: "⏳",
      action: () => onNavigatePage("finder"),
    },
    {
      id: "prashna",
      title: "Prashna",
      icon: "☸️",
      action: () => onNavigatePage("prashna"),
    },
    {
      id: "messages",
      title: "Messages",
      icon: "✉️",
      action: () => onNavigatePage("messages"),
    },
    {
      id: "epata",
      title: "e-PATA",
      icon: "🎓",
      action: () => onNavigatePage("epata"),
    },
    {
      id: "astroclock",
      title: "Clock",
      icon: "🕒",
      action: () => onNavigatePage("astroclock"),
    },
    {
      id: "terminal",
      title: "Terminal",
      icon: "💻",
      action: () => onNavigatePage("terminal"),
    },
    {
      id: "settings",
      title: "Settings",
      icon: "⚙️",
      action: () => onNavigatePage("settings"),
    },
    {
      id: "about",
      title: "About Me",
      icon: "👤",
      action: () => onNavigatePage("about"),
    },
    {
      id: "support",
      title: "Support",
      icon: "🤝",
      action: () => onNavigatePage("support"),
    },
    {
      id: "privacy",
      title: "Privacy",
      icon: "🔒",
      action: () => onNavigatePage("privacy"),
    },
    {
      id: "refresh",
      title: "Refresh",
      icon: "🔄",
      action: handleHardRefresh,
    },
  ];

  return (
    <div className={`home-page ${theme}`}>
      {/* Top Right Animated Update Indicator (displayed when new build is pushed) */}
      {hasUpdate && (
        <button
          type="button"
          className={`home-update-btn ${isUpdating ? "updating" : ""}`}
          onClick={handleApplyUpdate}
          title="New build available! Click to update app now"
          aria-label="New build available! Click to update app now"
        >
          <div className="home-update-halo" aria-hidden="true" />
          <div className="home-update-icon-wrap" aria-hidden="true">
            <svg
              className="home-update-svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
              <path d="M16 16h5v5" />
            </svg>
            <span className="home-update-badge-ping" />
          </div>
          <span className="home-update-label">
            {isUpdating ? "updating..." : "update"}
          </span>
        </button>
      )}

      <main className="home-main-container">
        {/* Hero Section: Clean Emblem + Welcome to e-Jataka */}
        <section className="home-hero-section" aria-label="Welcome banner">
          <div className="home-logo-wrap">
            <img
              src="./logo.png"
              alt="e-Jataka Emblem"
              className="home-logo-img"
            />
          </div>

          <p className="home-greeting-text">Welcome to</p>

          <h1 className="home-brand-title">e-Jataka</h1>

          <p className="home-brand-subtitle">
            A toolkit for Vedic Astrology Students.
          </p>
        </section>

        {/* 3 x 4 Icons Grid (No cards, no borders, icon + label underneath) */}
        <section className="home-icons-grid" aria-label="Application modules">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className="home-icon-item"
              onClick={item.action}
              title={item.title}
              aria-label={item.title}
            >
              <div className="home-icon-glyph" aria-hidden="true">
                {item.icon}
              </div>
              <span className="home-icon-label">{item.title}</span>
            </button>
          ))}
        </section>

        {/* Footer Disclaimer */}
        <footer className="home-footer-disclaimer">
          <p className="home-disclaimer-text">
            <strong>Disclaimer:</strong> This application is purely for Educational Purposes Only — Not for Commercial Use.
          </p>
        </footer>
      </main>
    </div>
  );
}
