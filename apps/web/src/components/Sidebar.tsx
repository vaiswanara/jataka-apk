import { useEffect, type ReactNode } from "react";
import { BUILD_INFO } from "../lib/buildInfo";

export type AppPageId = "jataka" | "matching" | "profiles" | "panchanga" | "astroclock" | "muhurtha" | "finder" | "settings" | "about" | "support" | "privacy";

export interface PageMenuItem {
  id: AppPageId;
  title: string;
  description: string;
  icon: ReactNode;
  badge?: string;
}

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activePage: AppPageId;
  onSelectPage: (id: AppPageId) => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}

// Crisp Vector SVG Icons
export const SunIcon = () => (
  <svg
    className="sun-icon"
    viewBox="0 0 24 24"
    width="20"
    height="20"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  >
    <circle cx="12" cy="12" r="4.5" fill="currentColor" fillOpacity="0.2" />
    <line x1="12" y1="1.5" x2="12" y2="3.5" />
    <line x1="12" y1="20.5" x2="12" y2="22.5" />
    <line x1="4.57" y1="4.57" x2="5.98" y2="5.98" />
    <line x1="18.02" y1="18.02" x2="19.43" y2="19.43" />
    <line x1="1.5" y1="12" x2="3.5" y2="12" />
    <line x1="20.5" y1="12" x2="22.5" y2="12" />
    <line x1="4.57" y1="19.43" x2="5.98" y2="18.02" />
    <line x1="18.02" y1="5.98" x2="19.43" y2="4.57" />
  </svg>
);

export const MarriageIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="Marriage Matching">
    💞
  </span>
);

export const CalendarIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  >
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

export const ClockIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  >
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

export const AstroClockIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  >
    <circle cx="12" cy="12" r="9.5" />
    <circle cx="12" cy="12" r="2.8" fill="currentColor" fillOpacity="0.25" />
    <line x1="12" y1="2.5" x2="12" y2="5" />
    <line x1="12" y1="19" x2="12" y2="21.5" />
    <line x1="2.5" y1="12" x2="5" y2="12" />
    <line x1="19" y1="12" x2="21.5" y2="12" />
    <line x1="12" y1="12" x2="15.8" y2="8.2" stroke="#ea580c" strokeWidth="2.4" />
    <line x1="12" y1="12" x2="8.2" y2="9.8" stroke="#0284c7" strokeWidth="2.2" />
  </svg>
);

export const SearchIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  >
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

export const SettingsIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  >
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

export const InstallIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  >
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

export const CloseIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="18"
    height="18"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  >
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

export const HamburgerIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  >
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
);

export const RefreshIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  >
    <polyline points="23 4 23 10 17 10" />
    <polyline points="1 20 1 14 7 14" />
    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
  </svg>
);

export const SupportIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="Support">
    🤝
  </span>
);

export const HeartIcon = SupportIcon;

export const UserIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  >
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

export const BookIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  >
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    <line x1="9" y1="7" x2="15" y2="7" />
    <line x1="9" y1="11" x2="15" y2="11" />
  </svg>
);

export const ShieldIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  >
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

// All Pages in the application (Strictly English)
export const APP_PAGES: PageMenuItem[] = [
  {
    id: "jataka",
    title: "Jataka",
    description: "Horoscope",
    icon: <SunIcon />,
  },
  {
    id: "matching",
    title: "Ashtakuta",
    description: "Marriage Matching",
    icon: <MarriageIcon />,
  },
  {
    id: "profiles",
    title: "Profile Book",
    description: "Saved Profiles",
    icon: <BookIcon />,
  },
  {
    id: "panchanga",
    title: "Panchanga",
    description: "Tithi, Vaara, Nakshatra...",
    icon: <CalendarIcon />,
  },
  {
    id: "astroclock",
    title: "Astro Clock",
    description: "Live Celestial Ephemeris Dial",
    icon: <AstroClockIcon />,
    //badge: "Live",
  },
  {
    id: "muhurtha",
    title: "Muhurtha",
    description: "Auspicious Timings",
    icon: <ClockIcon />,
  },
  {
    id: "settings",
    title: "Settings",
    description: "Ayanamsha, City & Backup",
    icon: <SettingsIcon />,
  },
  {
    id: "about",
    title: "About Me",
    description: "Srikanth Dharmavaram",
    icon: <UserIcon />,
  },

  {
    id: "support",
    title: "Support",
    description: "Voluntary Offering & Appreciation",
    icon: <HeartIcon />,
    badge: "Donate",
  },
  {
    id: "privacy",
    title: "Privacy Policy",
    description: "100% Client-Side & Local",
    icon: <ShieldIcon />,
  },
];

export default function Sidebar({
  isOpen,
  onClose,
  activePage,
  onSelectPage,
  theme,
  onToggleTheme,
}: SidebarProps) {
  const handleClose = () => {
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    onClose();
  };

  const handleHardRefresh = async () => {
    try {
      if (typeof window !== "undefined" && "caches" in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map((name) => caches.delete(name)));
      }
      if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        for (const reg of regs) {
          await reg.update().catch(() => { });
        }
      }
    } catch (e) {
      console.warn("Failed to clear cache during hard refresh:", e);
    }
    window.location.reload();
  };

  // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  return (
    <>
      {/* Backdrop overlay */}
      <div
        className={`sidebar-backdrop ${isOpen ? "open" : ""}`}
        onClick={handleClose}
        aria-hidden="true"
      />

      {/* Drawer */}
      <aside
        className={`sidebar-drawer ${isOpen ? "open" : ""}`}
        aria-label="Application Navigation Sidebar"
      >
        {/* Top Header: Small logo and "e-JATAKA" text. No subtitle/caption. */}
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <img src="/logo.png" alt="e-JATAKA" className="sidebar-logo-img" />
            <h2 className="sidebar-brand-title">e-JATAKA</h2>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={handleClose}
            aria-label="Close sidebar"
            title="Close menu (Esc)"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Section Title (English) */}
        <div className="sidebar-section-header">Navigation</div>

        {/* Navigation list */}
        <nav className="sidebar-content">
          {APP_PAGES.map((page) => {
            const isActive = activePage === page.id;
            return (
              <button
                key={page.id}
                type="button"
                className={`sidebar-page-item ${isActive ? "active" : ""} ${page.id === "support" ? "sidebar-support-item" : ""}`}
                onClick={() => {
                  onSelectPage(page.id);
                  if (typeof window !== "undefined" && window.innerWidth < 1024) {
                    handleClose();
                  }
                }}
                title={`${page.title} - ${page.description}`}
              >
                <div className="sidebar-page-icon">{page.icon}</div>
                <div className="sidebar-page-text">
                  <div className="sidebar-page-title-row">
                    <span className="sidebar-page-title">{page.title}</span>
                    {page.badge && <span className="sidebar-badge-pill">{page.badge}</span>}
                  </div>
                  <div className="sidebar-page-desc">{page.description}</div>
                </div>
                {isActive && <div className="sidebar-active-indicator-dot" />}
              </button>
            );
          })}

          {/* Quick Install App option for Android & iOS */}
          <button
            type="button"
            className="sidebar-page-item sidebar-install-item"
            onClick={() => {
              window.dispatchEvent(new CustomEvent("ejataka-trigger-install"));
              if (typeof window !== "undefined" && window.innerWidth < 1024) {
                handleClose();
              }
            }}
            title="Install e-Jataka as a Progressive Web App"
          >
            <div className="sidebar-page-icon">
              <InstallIcon />
            </div>
            <div className="sidebar-page-text">
              <div className="sidebar-page-title-row">
                <span className="sidebar-page-title">Install App</span>
              </div>
              <div className="sidebar-page-desc">Add to phone home screen (Offline)</div>
            </div>
          </button>

          {/* Hard Refresh button */}
          <button
            type="button"
            className="sidebar-page-item sidebar-refresh-item"
            onClick={handleHardRefresh}
            title="Hard refresh: Clear cache & reload the latest application updates"
          >
            <div className="sidebar-page-icon">
              <RefreshIcon />
            </div>
            <div className="sidebar-page-text">
              <div className="sidebar-page-title-row">
                <span className="sidebar-page-title">Hard Refresh</span>
              </div>
              <div className="sidebar-page-desc">Clear cache & reload app</div>
            </div>
          </button>
        </nav>

        {/* Sidebar Footer with Theme Toggle */}
        <div className="sidebar-footer">
          <span
            className="sidebar-footer-version"
            title={`Build ${BUILD_INFO.build} • Commit ${BUILD_INFO.commit} • ${BUILD_INFO.date}`}
          >
            e-Jataka 1.0 ({BUILD_INFO.commit})
          </span>
          <button
            type="button"
            className="sidebar-footer-theme-btn"
            onClick={onToggleTheme}
            title={`Switch to ${theme === "light" ? "Dark" : "Light"} mode`}
          >
            <span>{theme === "light" ? "🌙 Dark" : "☀️ Light"}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
