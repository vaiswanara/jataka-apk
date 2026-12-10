import { GraduationCap, House, Menu, ScrollText, Search, X, Sun } from "lucide-react";
import type { NavigationSection } from "../lib/navigationSections";
import { isPageEnabled, usePageVisibility } from "../lib/pageVisibility";
import type { AppPageId } from "./Sidebar";

interface BottomStatusBarProps {
  activePage: AppPageId;
  navigationSection: NavigationSection;
  onSelectPage: (id: AppPageId) => void;
  onToggleSidebar: () => void;
  isSidebarOpen: boolean;
  onOpenCommandPalette?: () => void;
}

const HOME_SHORTCUT = { id: "home", label: "Home", icon: House } as const;

const SHORTCUTS = {
  jataka: [
    HOME_SHORTCUT,
    { id: "sankalpa", label: "Sankalpa", icon: Sun },
    { id: "jataka", label: "Jataka", icon: ScrollText },
  ],
  epata: [
    HOME_SHORTCUT,
    { id: "epata", label: "Lessons", icon: GraduationCap },
  ],
} as const;

export default function BottomStatusBar({
  activePage,
  navigationSection,
  onSelectPage,
  onToggleSidebar,
  isSidebarOpen,
  onOpenCommandPalette,
}: BottomStatusBarProps) {
  const pageVisibility = usePageVisibility();
  const visibleShortcuts = SHORTCUTS[navigationSection].filter(({ id }) =>
    isPageEnabled(id, pageVisibility)
  );
  return (
    <nav className="app-bottom-status-bar" aria-label="Quick navigation">
      <div className="bottom-bar-inner">
        <button
          type="button"
          className="bottom-bar-btn"
          onClick={onToggleSidebar}
          aria-label={isSidebarOpen ? "Close menu" : "Open menu"}
          aria-expanded={isSidebarOpen}
        >
          <span className="bottom-bar-glyph" aria-hidden="true">{isSidebarOpen ? <X /> : <Menu />}</span>
          <span className="bottom-bar-label">Menu</span>
        </button>
        {visibleShortcuts.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className="bottom-bar-btn"
            onClick={() => onSelectPage(id)}
            aria-current={activePage === id ? "page" : undefined}
          >
            <span className="bottom-bar-glyph" aria-hidden="true"><Icon /></span>
            <span className="bottom-bar-label">{label}</span>
          </button>
        ))}
        {onOpenCommandPalette && (
          <button
            type="button"
            className="bottom-bar-btn"
            onClick={onOpenCommandPalette}
            aria-label="Quick Jump (Ctrl+K)"
            title="Quick Jump (Ctrl+K)"
          >
            <span className="bottom-bar-glyph" aria-hidden="true"><Search /></span>
            <span className="bottom-bar-label">Jump</span>
          </button>
        )}
      </div>
    </nav>
  );
}
