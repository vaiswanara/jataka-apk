import { useState, useEffect } from "react";
import { Calculator, CalendarDays, ClipboardCheck, GraduationCap, Grid2X2, HeartHandshake, Hourglass, ListChecks, Orbit, Sparkles, Telescope } from "lucide-react";
import type { AppPageId } from "./Sidebar";
import NavigationSectionSwitch, { type NavigationSectionProps } from "./NavigationSectionSwitch";
import { subscribeToAppUpdate, applyAppUpdate, checkForAppUpdate } from "../lib/appUpdate";
import { logger } from "../lib/logger";
import { DASHA_GOCHARA_FINDER_TITLE, getPageSection, PLANET_PLACEMENT_FINDER_TITLE } from "../lib/navigationSections";
import { isPageEnabled, usePageVisibility } from "../lib/pageVisibility";
import "../styles/homePage.css";

interface HomePageProps extends NavigationSectionProps {
  theme?: "light" | "dark";
  onNavigatePage: (pageId: AppPageId) => void;
  onOpenSidebar?: () => void;
  onOpenWhatsNew?: () => void;
  hasUnreadUpdates?: boolean;
}

const HOME_ITEMS = [
  { id: "jataka", title: "Jataka", icon: "📜" },
  { id: "matching", title: "Match", icon: "💞" },
  { id: "profiles", title: "Profiles", icon: "👥" },
  { id: "sankalpa", title: "Sankalpa", icon: "☀️" },
  { id: "panchanga", title: "Daily Panchanga", icon: "🗓️" },
  { id: "muhurtha", title: "Muhurtha Analyzer", icon: "📊" },
  { id: "prashna", title: "Prashna", icon: "☸️" },
  { id: "messages", title: "Messages", icon: "✉️" },
  { id: "epata", title: "Lessons", icon: <GraduationCap size="1em" /> },
  { id: "live-classes", title: "Live Classes", icon: <CalendarDays size="1em" /> },
  { id: "student-learning", title: "Bhava Explorer", icon: <Grid2X2 size="1em" /> },
  { id: "chart-practice", title: "Chart Practice", icon: <ClipboardCheck size="1em" /> },
  { id: "jataka-analyzer", title: "Jataka Analyzer", icon: <ListChecks size="1em" /> },
  { id: "tools", title: "Tools", icon: <Calculator size="1em" /> },
  { id: "dasha-gochara-lab", title: DASHA_GOCHARA_FINDER_TITLE, icon: <Orbit size="1em" /> },
  { id: "match-finder", title: "Match Finder", icon: <HeartHandshake size="1em" /> },
  { id: "muhurtha-finder", title: "Muhurtha Finder", icon: <Hourglass size="1em" /> },
  { id: "research", title: PLANET_PLACEMENT_FINDER_TITLE, icon: <Telescope size="1em" /> },
  { id: "astroclock", title: "Clock", icon: "🕒" },
  { id: "matrimony-book", title: "Matrimony Book", icon: "📖" },
  { id: "terminal", title: "Terminal", icon: "⌘" },
  { id: "whats-new", title: "What's New", icon: <Sparkles size="1em" /> },
  { id: "settings", title: "Settings", icon: "⚙️" },
  { id: "about", title: "About Me", icon: "👤" },
  { id: "support", title: "Support", icon: "🤝" },
  { id: "privacy", title: "Privacy", icon: "🔒" },
  { id: "refresh", title: "Refresh", icon: "🔄" },
] as const satisfies readonly { id: AppPageId | "refresh" | "whats-new"; title: string; icon: React.ReactNode }[];

export default function HomePage({
  theme = "light",
  onNavigatePage,
  navigationSection,
  onSelectSection,
  onOpenWhatsNew,
  hasUnreadUpdates = false,
}: HomePageProps) {
  const [hasUpdate, setHasUpdate] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const isLearningSection = navigationSection === "epata";
  const pageVisibility = usePageVisibility();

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

  const renderIcon = ({ id, title, icon }: (typeof HOME_ITEMS)[number]) => (
    <button
      key={id}
      type="button"
      className="home-icon-item"
      data-module={id}
      onClick={
        id === "refresh"
          ? handleHardRefresh
          : id === "whats-new"
            ? () => onOpenWhatsNew?.()
            : () => onNavigatePage(id)
      }
      title={title}
    >
      <div className="home-icon-glyph" aria-hidden="true">
        {icon}
        {id === "whats-new" && hasUnreadUpdates && (
          <span className="home-icon-new-badge">New</span>
        )}
      </div>
      <span className="home-icon-label">{title}</span>
    </button>
  );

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
        <section className="home-hero-section" aria-label="Welcome banner">
          <div className="home-logo-wrap">
            <img
              src="./logo.png"
              alt="e-Jataka Emblem"
              width={165}
              height={165}
              fetchPriority="high"
              decoding="sync"
              className="home-logo-img"
            />
          </div>

          <p className="home-greeting-text">Welcome to</p>

          <h1 className="home-brand-title">{isLearningSection ? "e-PATA" : "e-Jataka"}</h1>

          <p className="home-brand-subtitle">
            {isLearningSection
              ? "Video lessons and hands-on practice in Vedic Astrology."
              : "A toolkit for Vedic Astrology Students."}
          </p>

          <div className="home-section-switch">
            <NavigationSectionSwitch
              navigationSection={navigationSection}
              onSelectSection={onSelectSection}
            />
          </div>
        </section>

        <section
          className={`home-icons-grid ${isLearningSection ? "home-learning-grid" : ""}`}
          aria-label={isLearningSection ? "Learning modules" : "Astrology modules"}
        >
          {HOME_ITEMS.filter(({ id }) => id !== "refresh" && id !== "whats-new" && getPageSection(id) === navigationSection && isPageEnabled(id, pageVisibility)).map(renderIcon)}
        </section>

        <section className="home-icons-grid home-shared-grid" aria-label="Shared app tools">
          {HOME_ITEMS.filter((item) => (item.id === "refresh" || item.id === "whats-new" || getPageSection(item.id) === "shared") && isPageEnabled(item.id, pageVisibility)).map(renderIcon)}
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
