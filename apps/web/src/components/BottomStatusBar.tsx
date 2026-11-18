import {
  type AppPageId,
  HamburgerIcon,
  SunIcon,
  MarriageIcon,
  CalendarIcon,
  ClockIcon,
  SearchIcon,
  SettingsIcon,
  SupportIcon,
  HeartIcon,
  UserIcon,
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
    id: "panchanga",
    label: "Daily Panchanga",
    icon: <CalendarIcon />,
  },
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
      case "about":
        return <UserIcon />;
      case "support":
        return <SupportIcon />;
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
      case "about":
        return "About Me";
      case "support":
        return "Support";
    }
  };

  const isCustomPageActive = !BOTTOM_NAV_ITEMS.some((item) => item.id === activePage);

  return (
    <footer className="app-bottom-status-bar" role="navigation" aria-label="Bottom Navigation Bar">
      <div className="bottom-bar-inner">
        {/* 1. Humberg Sidebar Icon placed at Left Corner */}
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

        {/* 2. Main Navigation Icons with Equal Distance */}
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

        {/* When an extra page from the sidebar is active, display its icon cleanly */}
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

        {/* 3. Engine Ready Animated Green Dot placed at Right Corner */}
        <div
          className="bottom-bar-status-chip"
          title="e-Jataka Engine Ready (Offline Active)"
          aria-label="e-Jataka Engine Ready"
          role="status"
        >
          <span className="status-indicator-dot" />
        </div>
      </div>
    </footer>
  );
}
