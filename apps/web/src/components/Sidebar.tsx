import { Fragment, useEffect, useState, type ReactNode } from "react";
import { BookOpen, Calculator, CalendarDays, ClipboardCheck, Columns2, Grid2X2, HeartHandshake, Hourglass, ListChecks, Orbit, Sparkles, Telescope } from "lucide-react";
import { BUILD_INFO } from "../lib/buildInfo";
import { APP_DISPLAY_NAME } from "../lib/appVersion";
import { getUnreadMessagesCount, MESSAGES_CHANGED_EVENT } from "../lib/messages";
import { DASHA_GOCHARA_FINDER_TITLE, getPageSection, PLANET_PLACEMENT_FINDER_TITLE } from "../lib/navigationSections";
import { isPageEnabled, usePageVisibility } from "../lib/pageVisibility";
import NavigationSectionSwitch, { type NavigationSectionProps } from "./NavigationSectionSwitch";

export type AppPageId = "home" | "jataka" | "advanced-suite" | "epata" | "live-classes" | "tools" | "research" | "matching" | "matrimony-book" | "match-finder" | "profiles" | "panchanga" | "sankalpa" | "astroclock" | "muhurtha" | "finder" | "muhurtha-finder" | "settings" | "about" | "support" | "privacy" | "messages" | "prashna" | "terminal" | "astrology-fundamentals" | "student-learning" | "chart-practice" | "dasha-gochara-lab" | "jataka-analyzer" | "rule-studio" | "birth-death";

export interface PageMenuItem {
  id: AppPageId;
  title: string;
  description: string;
  icon: ReactNode;
  badge?: string;
  href?: string;
}

interface SidebarProps extends NavigationSectionProps {
  isOpen: boolean;
  onClose: () => void;
  onToggleDesktopSidebar?: () => void;
  activePage: AppPageId;
  onSelectPage: (id: AppPageId) => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onOpenWhatsNew?: () => void;
  hasUnreadUpdates?: boolean;
  isSplitOpen?: boolean;
  onToggleSplitView?: () => void;
}

// Uniform Emoji Icons (Matching Home Screen & Status Bar)
export const HomeIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="Home">
    🏠
  </span>
);

export const SunIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="e-Jataka">
    📜
  </span>
);

export const JatakaIcon = SunIcon;

export const EpataIcon = () => (
  <span className="nav-emoji-icon" aria-hidden="true">
    🎓
  </span>
);

export const MarriageIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="e-Match">
    💞
  </span>
);

export const BookIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="e-Profiles">
    👥
  </span>
);

export const CalendarIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="e-Panchanga">
    🗓️
  </span>
);

export const SankalpaIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="e-Sankalpa">
    ☀️
  </span>
);

export const ClockIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="Muhurtha">
    ⏳
  </span>
);

export const AstroClockIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="e-Clock">
    🕒
  </span>
);

export const SearchIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="Muhurtha">
    ⏳
  </span>
);

export const FinderIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="Muhurtha Finder">
    ⌛
  </span>
);

export const AnalyzerIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="Muhurtha Analyzer">
    📊
  </span>
);

export const SettingsIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="Settings">
    ⚙️
  </span>
);

export const MessageIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="Messages">
    ✉️
  </span>
);

export const PrashnaIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="e-Prashna">
    ☸️
  </span>
);

export const TerminalIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="Terminal CLI">
    ⌘
  </span>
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
  <span className="nav-emoji-icon" role="img" aria-label="Refresh">
    🔄
  </span>
);

export const SupportIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="Support">
    🤝
  </span>
);

export const HeartIcon = SupportIcon;

export const UserIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="About Me">
    👤
  </span>
);

export const ShieldIcon = () => (
  <span className="nav-emoji-icon" role="img" aria-label="Privacy">
    🔒
  </span>
);

// All Pages in the application (Strictly English)
export const APP_PAGES: PageMenuItem[] = [
  {
    id: "home",
    title: "Home",
    description: "Welcome & Feature Dashboard",
    icon: <HomeIcon />,
  },
  {
    id: "sankalpa",
    title: "Sankalpa",
    description: "Daily Puja & Ritual Sankalpa",
    icon: <SankalpaIcon />,
  },
  {
    id: "panchanga",
    title: "Daily Panchanga",
    description: "Tithi, Vaara, Nakshatra...",
    icon: <CalendarIcon />,
  },
  {
    id: "profiles",
    title: "Profiles",
    description: "Saved Horoscopes & Profiles",
    icon: <BookIcon />,
  },
  {
    id: "jataka",
    title: "Jataka",
    description: "Horoscope & Divisional Charts",
    icon: <SunIcon />,
  },
  {
    id: "advanced-suite",
    title: "Advanced Jataka",
    description: "20-Varga, Upagrahas, Hora & JSON",
    icon: <Sparkles size={18} aria-hidden="true" />,
    badge: "NEW",
  },
  {
    id: "matching",
    title: "Match",
    description: "Ashtakuta Marriage Matching",
    icon: <MarriageIcon />,
  },
  {
    id: "muhurtha",
    title: "Muhurtha Analyzer",
    description: "Kundali Chart, Doshas, Tables & Scanner",
    icon: <AnalyzerIcon />,
  },
  {
    id: "prashna",
    title: "Prashna",
    description: "Sri Prashna Chakra Oracle",
    icon: <PrashnaIcon />,
  },
  {
    id: "astroclock",
    title: "Clock",
    description: "Live Celestial Ephemeris Dial",
    icon: <AstroClockIcon />,
  },
  {
    id: "matrimony-book",
    title: "Matrimony Book",
    description: "Digital Alliance Register & Notes",
    icon: (
      <span className="nav-emoji-icon" role="img" aria-label="Matrimony Book">
        📖
      </span>
    ),
  },
  {
    id: "messages",
    title: "Messages",
    description: "Class Notices & Announcements",
    icon: <MessageIcon />,
  },
  {
    id: "epata",
    title: "Lessons",
    description: "Recorded Classes & Study Notes",
    icon: <EpataIcon />,
  },
  {
    id: "live-classes",
    title: "Live Classes",
    description: "Class schedule and Google Meet links",
    icon: <CalendarDays size={20} aria-hidden="true" />,
    href: "./?page=live-classes",
  },
  {
    id: "student-learning",
    title: "Bhava Explorer",
    description: "Explore Bhavas in a practice Rashi chart",
    icon: <Grid2X2 size={20} aria-hidden="true" />,
    href: "./?page=student-learning",
  },
  {
    id: "chart-practice",
    title: "Chart Practice",
    description: "Read a chart and check your answers",
    icon: <ClipboardCheck size={20} aria-hidden="true" />,
    href: "./?page=chart-practice",
  },
  {
    id: "jataka-analyzer",
    title: "Jataka Analyzer",
    description: "Evaluate classical conditions for pass or fail",
    icon: <ListChecks size={20} aria-hidden="true" />,
    href: "./?page=jataka-analyzer",
  },
  {
    id: "tools",
    title: "Tools",
    description: "Ghati-Phala conversion and calculation practice",
    icon: <Calculator size={20} aria-hidden="true" />,
    href: "./?page=tools",
  },
  {
    id: "dasha-gochara-lab",
    title: DASHA_GOCHARA_FINDER_TITLE,
    description: "Study Vimshottari periods and transits on a chosen date",
    icon: <Orbit size={20} aria-hidden="true" />,
    href: "./?page=dasha-gochara-lab",
  },
  {
    id: "match-finder",
    title: "Match Finder",
    description: "Compatibility & Chart Conditions",
    icon: <HeartHandshake size={20} aria-hidden="true" />,
    href: "./?page=match-finder",
  },
  {
    id: "muhurtha-finder",
    title: "Muhurtha Finder",
    description: "Find Dates and Auspicious Time Ranges",
    icon: <Hourglass size={20} aria-hidden="true" />,
    href: "./?page=muhurtha-finder",
  },
  {
    id: "research",
    title: PLANET_PLACEMENT_FINDER_TITLE,
    description: "Find matching planetary placements",
    icon: <Telescope size={20} aria-hidden="true" />,
    href: "./?page=research",
  },
  {
    id: "terminal",
    title: "SSH Terminal",
    description: "Vedic CLI & Command Interface",
    icon: <TerminalIcon />,
    badge: "CLI",
  },
  {
    id: "astrology-fundamentals",
    title: "Astrology Fundamentals",
    description: "Interactive Grahas, Rashis, Nakshatras, Bhavas & Maitri",
    icon: <BookOpen size={20} aria-hidden="true" />,
    href: "./?page=astrology-fundamentals",
  },
  {
    id: "settings",
    title: "Settings",
    description: "Ayanamsha, City & Preferences",
    icon: <SettingsIcon />,
  },
  {
    id: "about",
    title: "About Me",
    description: "Srikanth Dharmavaram (Vaiswanara)",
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
    title: "Privacy",
    description: "100% Client-Side & Local",
    icon: <ShieldIcon />,
  },
];

export default function Sidebar({
  isOpen,
  onClose,
  onToggleDesktopSidebar,
  activePage,
  onSelectPage,
  theme,
  onToggleTheme,
  navigationSection,
  onSelectSection,
  onOpenWhatsNew,
  hasUnreadUpdates = false,
  isSplitOpen = false,
  onToggleSplitView,
}: SidebarProps) {
  const [unreadCount, setUnreadCount] = useState(getUnreadMessagesCount);
  const pageVisibility = usePageVisibility();

  useEffect(() => {
    const handler = () => setUnreadCount(getUnreadMessagesCount());
    window.addEventListener(MESSAGES_CHANGED_EVENT, handler);
    return () => window.removeEventListener(MESSAGES_CHANGED_EVENT, handler);
  }, []);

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

  const visiblePages = (
    navigationSection === "jataka"
      ? APP_PAGES.filter(({ id }) => {
          const sec = getPageSection(id);
          return sec === "jataka" || sec === "shared";
        })
      : [
          ...APP_PAGES.filter(({ id }) => id === "home"),
          ...APP_PAGES.filter(({ id }) => getPageSection(id) === navigationSection),
          ...APP_PAGES.filter(({ id }) => id !== "home" && getPageSection(id) === "shared"),
        ]
  ).filter(({ id }) => isPageEnabled(id, pageVisibility));

  function renderPage(page: PageMenuItem) {
    const { id } = page;
    const isActive = activePage === id;
    const PageItem = page.href ? "a" : "button";
    const badge = id === "messages" && unreadCount > 0 ? String(unreadCount) : page.badge;
    return (
      <PageItem
        key={id}
        type={page.href ? undefined : "button"}
        href={page.href}
        aria-current={isActive ? "page" : undefined}
        className={`sidebar-page-item ${isActive ? "active" : ""} ${id === "support" ? "sidebar-support-item" : ""}`}
        onClick={(e) => {
          if (page.href) {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
          }
          onSelectPage(id);
          if (window.innerWidth < 1024) handleClose();
        }}
        title={`${page.title} - ${page.description}`}
      >
        <div className="sidebar-page-icon">{page.icon}</div>
        <div className="sidebar-page-text">
          <div className="sidebar-page-title-row">
            <span className="sidebar-page-title">{page.title}</span>
            {badge && <span className="sidebar-badge-pill">{badge}</span>}
          </div>
        </div>
        {isActive && <div className="sidebar-active-indicator-dot" />}
      </PageItem>
    );
  }

  function renderWhatsNewButton() {
    if (!onOpenWhatsNew) return null;
    return (
      <button
        key="whats-new"
        type="button"
        className="sidebar-page-item"
        onClick={() => {
          onOpenWhatsNew();
          if (typeof window !== "undefined" && window.innerWidth < 1024) handleClose();
        }}
        title="What's New - View recent features, improvements, and bug fixes"
      >
        <div className="sidebar-page-icon">
          <Sparkles size={20} aria-hidden="true" />
        </div>
        <div className="sidebar-page-text">
          <div className="sidebar-page-title-row">
            <span className="sidebar-page-title">What&apos;s New</span>
            {hasUnreadUpdates && <span className="sidebar-badge-pill">New</span>}
          </div>
        </div>
      </button>
    );
  }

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
        {/* Top Header: Small logo and "Vaiswanara" text. No subtitle/caption. */}
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <img src="./logo.png" alt="Vaiswanara" className="sidebar-logo-img" />
            <h2 className="sidebar-brand-title">Vaiswanara</h2>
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
          {onToggleDesktopSidebar && (
            <button
              type="button"
              className="sidebar-desktop-toggle-btn"
              onClick={onToggleDesktopSidebar}
              aria-label="Hide sidebar"
              title="Hide sidebar"
            >
              «
            </button>
          )}
        </div>

        <div className="sidebar-section-switch">
          <NavigationSectionSwitch
            navigationSection={navigationSection}
            onSelectSection={onSelectSection}
          />
        </div>

        {/* Navigation list */}
        <nav className="sidebar-content">
          {visiblePages.map((page) => (
            page.id === "messages"
              ? <Fragment key={page.id}>{renderPage(page)}{renderWhatsNewButton()}</Fragment>
              : renderPage(page)
          ))}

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
            </div>
          </button>
        </nav>

        {/* Sidebar Footer with Theme Toggle */}
        <div className="sidebar-footer">
          <span
            className="sidebar-footer-version"
            title={`Build ${BUILD_INFO.build} • Commit ${BUILD_INFO.commit} • ${BUILD_INFO.date}`}
          >
            {APP_DISPLAY_NAME} ({BUILD_INFO.commit})
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            {onToggleSplitView && (
              <button
                type="button"
                className={`sidebar-footer-theme-btn${isSplitOpen ? " active" : ""}`}
                onClick={onToggleSplitView}
                title={isSplitOpen ? "Close Split Workspace" : "Open Side-by-Side Split Workspace"}
                aria-pressed={isSplitOpen}
              >
                <Columns2 size={14} aria-hidden="true" />
                <span>{isSplitOpen ? "Split On" : "Split"}</span>
              </button>
            )}
            <button
              type="button"
              className="sidebar-footer-theme-btn"
              onClick={onToggleTheme}
              title={`Switch to ${theme === "light" ? "Dark" : "Light"} mode`}
            >
              <span>{theme === "light" ? "🌙 Dark" : "☀️ Light"}</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
