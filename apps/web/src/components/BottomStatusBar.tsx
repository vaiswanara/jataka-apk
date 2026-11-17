import {
  type AppPageId,
  HamburgerIcon,
  SunIcon,
  MarriageIcon,
  CalendarIcon,
  ClockIcon,
  SearchIcon,
  SettingsIcon,
} from "./Sidebar";

interface BottomStatusBarProps {
  activePage: AppPageId;
  onSelectPage: (id: AppPageId) => void;
  onToggleSidebar: () => void;
  isSidebarOpen: boolean;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}

// Extensible Bottom Bar navigation items (Icon-only)
export interface BottomNavItem {
  id: AppPageId;
  label: string;
  icon: React.ReactNode;
}

export const BOTTOM_NAV_ITEMS: BottomNavItem[] = [
  {
    id: "jataka",
    label: "Jataka",
    icon: <SunIcon />,
  },
  {
    id: "matching",
    label: "Marriage Matching",
    icon: <MarriageIcon />,
  },
  // Additional items can easily be enabled here:
  // {
  //   id: "panchanga",
  //   label: "Panchanga",
  //   icon: <CalendarIcon />,
  // },
  // {
  //   id: "muhurtha",
  //   label: "Muhurtha",
  //   icon: <ClockIcon />,
  // },
];

export default function BottomStatusBar({
  activePage,
  onSelectPage,
  onToggleSidebar,
  isSidebarOpen,
  theme,
  onToggleTheme,
}: BottomStatusBarProps) {
  const renderCurrentPageIcon = (pageId: AppPageId) => {
    switch (pageId) {
      case "matching":
        return <MarriageIcon />;
      case "panchanga":
        return <CalendarIcon />;
      case "muhurtha":
        return <ClockIcon />;
      case "finder":
        return <SearchIcon />;
      case "settings":
        return <SettingsIcon />;
      default:
        return null;
    }
  };

  const getPageTitle = (pageId: AppPageId) => {
    switch (pageId) {
      case "jataka":
        return "Jataka";
      case "matching":
        return "Marriage Matching";
      case "panchanga":
        return "Daily Panchanga";
      case "muhurtha":
        return "Muhurtha";
      case "finder":
        return "Muhurtha Finder";
      case "settings":
        return "Settings";
    }
  };

  const isCustomPageActive = !BOTTOM_NAV_ITEMS.some((item) => item.id === activePage);

  return (
    <footer className="app-bottom-status-bar" role="navigation" aria-label="Bottom Navigation Bar">
      <div className="bottom-bar-inner">
        {/* 1. Humberg Sidebar Icon */}
        <button
          type="button"
          className={`bottom-bar-btn bottom-bar-hamburger ${isSidebarOpen ? "sidebar-open active" : ""}`}
          onClick={onToggleSidebar}
          title={isSidebarOpen ? "Close menu" : "Open sidebar menu"}
          aria-label="Open sidebar menu"
          aria-expanded={isSidebarOpen}
        >
          <HamburgerIcon />
        </button>

        {/* 2. Jataka Page (Sun icon) + Extensible Future Pages (Icons only) */}
        {BOTTOM_NAV_ITEMS.map((item) => {
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-bar-btn ${item.id === "jataka" ? "bottom-bar-jataka-btn" : ""} ${isActive ? "active" : ""}`}
              onClick={() => onSelectPage(item.id)}
              title={item.label}
              aria-label={item.label}
              aria-pressed={isActive}
            >
              {item.icon}
            </button>
          );
        })}

        {/* 3. When an extra page from the sidebar is active, display its icon cleanly here */}
        {isCustomPageActive && (
          <button
            type="button"
            className="bottom-bar-btn active"
            onClick={() => onSelectPage(activePage)}
            title={getPageTitle(activePage)}
            aria-label={getPageTitle(activePage)}
          >
            {renderCurrentPageIcon(activePage)}
          </button>
        )}

        {/* 4. Live Engine Status Indicator Dot */}
        <div className="bottom-bar-status-chip" title="e-Jataka Engine Ready">
          <span className="status-indicator-dot" />
        </div>
      </div>
    </footer>
  );
}
