import { useEffect, useMemo, useRef, useState } from "react";
import { printElementOrExportPdf } from "../lib/printHelper";
import {
  ArrowRight,
  BookmarkPlus,
  CloudUpload,
  Columns2,
  EyeOff,
  Heart,
  HeartHandshake,
  Keyboard,
  ListChecks,
  Moon,
  PanelLeft,
  Printer,
  Search,
  Sparkles,
  Sun,
  Tag,
  Terminal,
  Trash2,
  User,
  X,
} from "lucide-react";
import { readPrivacyMode, writePrivacyMode } from "../lib/consultationNotes";
import { getCloudSyncStatus, syncWithGoogleDrive } from "../lib/googleDriveSync";
import { readAnalyzerTopics, writeAnalyzerActiveTopicId, type AnalyzerTopic } from "../lib/jatakaAnalyzer";
import { readMatrimonyBooks } from "../lib/matrimonyBook";
import {
  deleteCustomWorkspacePreset,
  getAllWorkspacePresets,
  saveCustomWorkspacePreset,
  type WorkspacePreset,
} from "../lib/workspacePresets";
import { APP_PAGES, type AppPageId } from "./Sidebar";
import { readBirthProfiles, displayBirthDate, type BirthProfile } from "../lib/profiles";
import { isPageEnabled, usePageVisibility } from "../lib/pageVisibility";
import "../styles/commandPalette.css";

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPage: (pageId: AppPageId) => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onToggleDesktopSidebar: () => void;
  onOpenWhatsNew: () => void;
  activePage?: AppPageId;
  splitPage?: AppPageId | null;
  isDesktopViewport?: boolean;
  isSplitOpen?: boolean;
  onToggleSplitView?: () => void;
  onApplyWorkspacePreset?: (preset: WorkspacePreset) => void;
  onOpenShortcuts?: () => void;
}

type PaletteItem =
  | {
      kind: "page";
      id: string;
      title: string;
      subtitle: string;
      badge?: string;
      pageId: AppPageId;
      icon: React.ReactNode;
      searchText: string;
    }
  | {
      kind: "profile";
      id: string;
      title: string;
      subtitle: string;
      profile: BirthProfile;
      searchText: string;
    }
  | {
      kind: "preset";
      id: string;
      title: string;
      subtitle: string;
      preset: WorkspacePreset;
      searchText: string;
    }
  | {
      kind: "topic";
      id: string;
      title: string;
      subtitle: string;
      topic: AnalyzerTopic;
      searchText: string;
    }
  | {
      kind: "matrimony";
      id: string;
      title: string;
      subtitle: string;
      searchText: string;
    }
  | {
      kind: "action";
      id: string;
      title: string;
      subtitle: string;
      icon: React.ReactNode;
      run: () => void;
      searchText: string;
    };

function openProfileInJataka(profile: BirthProfile, onSelectPage: (pageId: AppPageId) => void) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("page", "jataka");
    url.searchParams.set("name", profile.name);
    url.searchParams.set("gender", profile.gender);
    url.searchParams.set("dob", profile.date);
    url.searchParams.set("tob", profile.time);
    url.searchParams.set("city", profile.cityKey);
    if (profile.manualCoords) {
      url.searchParams.set("manual", "1");
      url.searchParams.set("place", profile.placeName || "");
      url.searchParams.set("lat", String(profile.latitude ?? 17.385));
      url.searchParams.set("lon", String(profile.longitude ?? 78.4867));
      url.searchParams.set("tz", String(profile.timezoneOffset ?? 5.5));
    } else {
      url.searchParams.delete("manual");
      url.searchParams.delete("place");
      url.searchParams.delete("lat");
      url.searchParams.delete("lon");
      url.searchParams.delete("tz");
    }
    window.history.pushState({}, "", url.toString());
  } catch {
    // Fallback to plain page navigation
  }
  window.dispatchEvent(new CustomEvent("ejataka-jataka-profile-select", { detail: profile }));
  onSelectPage("jataka");
}

function openProfileInAnalyzer(profile: BirthProfile, onSelectPage: (pageId: AppPageId) => void) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("page", "jataka-analyzer");
    url.searchParams.set("birthProfileId", profile.id);
    window.history.pushState({}, "", url.toString());
  } catch {
    // Fallback
  }
  window.dispatchEvent(new CustomEvent("ejataka-analyzer-profile-select", { detail: profile.id }));
  onSelectPage("jataka-analyzer");
}

function openProfileInMatch(profile: BirthProfile, onSelectPage: (pageId: AppPageId) => void) {
  const role: "bride" | "groom" = profile.gender === "Female" ? "bride" : "groom";
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("page", "matching");
    const prefix = role === "bride" ? "b_" : "g_";
    url.searchParams.set(`${prefix}name`, profile.name);
    url.searchParams.set(`${prefix}dob`, profile.date);
    url.searchParams.set(`${prefix}tob`, profile.time);
    url.searchParams.set(`${prefix}city`, profile.cityKey);
    if (profile.manualCoords) {
      url.searchParams.set(`${prefix}place`, profile.placeName || "");
      url.searchParams.set(`${prefix}lat`, String(profile.latitude ?? 17.385));
      url.searchParams.set(`${prefix}lon`, String(profile.longitude ?? 78.4867));
      url.searchParams.set(`${prefix}tz`, String(profile.timezoneOffset ?? 5.5));
    } else {
      url.searchParams.delete(`${prefix}place`);
      url.searchParams.delete(`${prefix}lat`);
      url.searchParams.delete(`${prefix}lon`);
      url.searchParams.delete(`${prefix}tz`);
    }
    window.history.pushState({}, "", url.toString());
  } catch {
    // Fallback
  }
  window.dispatchEvent(new CustomEvent("ejataka-match-profile-select", { detail: { role, profile } }));
  onSelectPage("matching");
}

export default function CommandPalette({
  isOpen,
  onClose,
  onSelectPage,
  theme,
  onToggleTheme,
  onToggleDesktopSidebar,
  onOpenWhatsNew,
  activePage,
  splitPage,
  isDesktopViewport = true,
  isSplitOpen,
  onToggleSplitView,
  onApplyWorkspacePreset,
  onOpenShortcuts,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [presetVersion, setPresetVersion] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const pageVisibility = usePageVisibility();

  const profiles = useMemo(() => (isOpen ? readBirthProfiles() : []), [isOpen]);
  const presets = useMemo(() => (isOpen ? getAllWorkspacePresets() : []), [isOpen, presetVersion]);
  const analyzerTopics = useMemo(() => (isOpen ? readAnalyzerTopics() : []), [isOpen]);
  const matrimonyBooks = useMemo(() => (isOpen ? readMatrimonyBooks() : []), [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery("");
    setSelectedIndex(0);
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);
    return () => window.clearTimeout(id);
  }, [isOpen]);

  const items = useMemo<PaletteItem[]>(() => {
    if (!isOpen) return [];

    const pageItems: PaletteItem[] = APP_PAGES.filter((p) => isPageEnabled(p.id, pageVisibility)).map((p) => ({
      kind: "page",
      id: `page:${p.id}`,
      title: p.title,
      subtitle: p.description,
      badge: p.badge,
      pageId: p.id,
      icon: p.icon,
      searchText: `${p.title} ${p.description} ${p.id} ${p.badge ?? ""}`.toLowerCase(),
    }));

    const profileItems: PaletteItem[] = profiles.map((bp) => {
      const place = bp.placeName || bp.cityKey || "";
      const dob = displayBirthDate(bp.date);
      return {
        kind: "profile",
        id: `profile:${bp.id}`,
        title: bp.name,
        subtitle: `${dob} · ${bp.time.slice(0, 5)}${place ? ` · ${place}` : ""}`,
        profile: bp,
        searchText: `${bp.name} ${bp.date} ${dob} ${place} ${bp.notes ?? ""} ${bp.category ?? ""} profile client`.toLowerCase(),
      };
    });

    const presetItems: PaletteItem[] =
      onApplyWorkspacePreset && isDesktopViewport
        ? presets.map((preset) => ({
            kind: "preset",
            id: `preset:${preset.id}`,
            title: preset.name,
            subtitle: preset.subtitle,
            preset,
            searchText: `${preset.name} ${preset.subtitle} ${preset.page} preset mode workspace`.toLowerCase(),
          }))
        : [];

    const topicItems: PaletteItem[] = analyzerTopics.map((topic) => ({
      kind: "topic",
      id: `topic:${topic.id}`,
      title: `Analyzer: ${topic.label}`,
      subtitle: "Open Jataka Analyzer with this topic",
      topic,
      searchText: `${topic.label} ${topic.id} analyzer topic rules`.toLowerCase(),
    }));

    const matrimonyItems: PaletteItem[] = matrimonyBooks.flatMap((book) =>
      book.entries.map((entry) => {
        const extra = [entry.location, entry.educationOrJob, entry.gotram].filter(Boolean).join(" · ");
        return {
          kind: "matrimony" as const,
          id: `matrimony:${book.id}:${entry.id}`,
          title: entry.birth.name,
          subtitle: `Matrimony Book (${book.title})${extra ? ` · ${extra}` : ""}`,
          searchText: `${entry.birth.name} ${book.title} ${extra} matrimony alliance match`.toLowerCase(),
        };
      }),
    );

    const cloudStatus = getCloudSyncStatus();

    const actionItems: PaletteItem[] = [
      ...(onApplyWorkspacePreset && activePage && isDesktopViewport
        ? [
            {
              kind: "action" as const,
              id: "action:save-preset",
              title: "Save Current View as Workspace Preset",
              subtitle: splitPage ? `Saves ${activePage} + ${splitPage} split` : `Saves ${activePage}`,
              icon: <BookmarkPlus size={18} aria-hidden="true" />,
              run: () => {
                const name = window.prompt("Workspace Preset Name (e.g. Health Workspace):");
                if (!name || !name.trim()) return;
                saveCustomWorkspacePreset({
                  name: name.trim(),
                  subtitle: splitPage ? `${activePage} + ${splitPage} split` : `${activePage} workspace`,
                  icon: "⭐",
                  page: activePage,
                  splitPage: splitPage ?? null,
                });
                setPresetVersion((v) => v + 1);
              },
              searchText: "save workspace preset custom layout view",
            },
          ]
        : []),
      {
        kind: "action",
        id: "action:toggle-theme",
        title: theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode",
        subtitle: "Toggle application color theme",
        icon: theme === "dark" ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />,
        run: onToggleTheme,
        searchText: "theme dark light mode appearance toggle",
      },
      {
        kind: "action",
        id: "action:toggle-sidebar",
        title: "Toggle Desktop Sidebar",
        subtitle: "Show or hide the left navigation panel",
        icon: <PanelLeft size={18} aria-hidden="true" />,
        run: onToggleDesktopSidebar,
        searchText: "sidebar panel toggle hide show navigation",
      },
      {
        kind: "action",
        id: "action:whats-new",
        title: "Open What's New",
        subtitle: "View recent updates and changelog",
        icon: <Sparkles size={18} aria-hidden="true" />,
        run: onOpenWhatsNew,
        searchText: "whats new changelog updates release notes",
      },
      ...(onToggleSplitView
        ? [
            {
              kind: "action" as const,
              id: "action:split-view",
              title: isSplitOpen ? "Close Split Workspace" : "Open Split Workspace (Dual View)",
              subtitle: "View two tools side-by-side on desktop",
              icon: <Columns2 size={18} aria-hidden="true" />,
              run: onToggleSplitView,
              searchText: "split dual view side by side workspace",
            },
          ]
        : []),
      {
        kind: "action",
        id: "action:privacy-mode",
        title: readPrivacyMode() ? "Disable Screen-Share Privacy Mode" : "Enable Screen-Share Privacy Mode",
        subtitle: "Blur client birth details & notes during screen-sharing",
        icon: <EyeOff size={18} aria-hidden="true" />,
        run: () => writePrivacyMode(!readPrivacyMode()),
        searchText: "privacy screen share blur mask client hide",
      },
      {
        kind: "action",
        id: "action:print",
        title: "Print / Save Current Page as PDF",
        subtitle: "Open browser print dialog",
        icon: <Printer size={18} aria-hidden="true" />,
        run: () => window.setTimeout(() => void printElementOrExportPdf(null, "eJataka_Page.pdf", "e-Jataka Page"), 80),
        searchText: "print pdf save export report",
      },
      {
        kind: "action",
        id: "action:drive-sync",
        title: cloudStatus.connected ? "Sync Now with Google Drive" : "Open Backup & Google Drive Settings",
        subtitle: cloudStatus.connected ? "Sync profiles & settings with your Drive" : "Configure Google Drive backup & settings",
        icon: <CloudUpload size={18} aria-hidden="true" />,
        run: () => {
          if (cloudStatus.connected) {
            void syncWithGoogleDrive();
          } else {
            onSelectPage("settings");
          }
        },
        searchText: "google drive sync backup cloud export restore settings",
      },
      ...(onOpenShortcuts
        ? [
            {
              kind: "action" as const,
              id: "action:shortcuts",
              title: "Keyboard Shortcuts Cheat Sheet",
              subtitle: "Shortcut: Press ? anywhere",
              icon: <Keyboard size={18} aria-hidden="true" />,
              run: onOpenShortcuts,
              searchText: "keyboard shortcuts help cheat sheet keys",
            },
          ]
        : []),
      {
        kind: "action",
        id: "action:terminal",
        title: "Open AstroTerminal (CLI)",
        subtitle: "Shortcut: Ctrl + ` or F2",
        icon: <Terminal size={18} aria-hidden="true" />,
        run: () => onSelectPage("terminal"),
        searchText: "terminal cli ssh command prompt dasha",
      },
    ];

    const q = query.trim().toLowerCase();
    if (!q) {
      // Show workspace presets, top profiles, quick actions, then pages
      return [...presetItems, ...profileItems.slice(0, 5), ...actionItems, ...pageItems];
    }

    const terms = q.split(/\s+/).filter(Boolean);
    const all = [...presetItems, ...profileItems, ...topicItems, ...matrimonyItems, ...pageItems, ...actionItems];
    return all
      .filter((item) => terms.every((t) => item.searchText.includes(t)))
      .sort((a, b) => {
        const aStarts = a.title.toLowerCase().startsWith(q) ? 0 : 1;
        const bStarts = b.title.toLowerCase().startsWith(q) ? 0 : 1;
        return aStarts - bStarts;
      });
  }, [isOpen, pageVisibility, profiles, presets, analyzerTopics, matrimonyBooks, theme, query, activePage, splitPage, isDesktopViewport, onToggleTheme, onToggleDesktopSidebar, onOpenWhatsNew, onSelectPage, isSplitOpen, onToggleSplitView, onApplyWorkspacePreset, onOpenShortcuts]);

  useEffect(() => {
    setSelectedIndex((prev) => {
      if (items.length === 0) return 0;
      return Math.min(prev, items.length - 1);
    });
  }, [items.length]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector(`[data-index="${selectedIndex}"]`);
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }, [selectedIndex]);

  const executeItem = (item: PaletteItem) => {
    onClose();
    if (item.kind === "page") {
      onSelectPage(item.pageId);
    } else if (item.kind === "preset") {
      onApplyWorkspacePreset?.(item.preset);
    } else if (item.kind === "topic") {
      writeAnalyzerActiveTopicId(item.topic.id);
      window.dispatchEvent(new CustomEvent("ejataka-analyzer-topic-select", { detail: item.topic.id }));
      onSelectPage("jataka-analyzer");
    } else if (item.kind === "matrimony") {
      onSelectPage("matrimony-book");
    } else if (item.kind === "profile") {
      openProfileInJataka(item.profile, onSelectPage);
    } else {
      item.run();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="cmdk-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Command Palette"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cmdk-modal">
        <div className="cmdk-input-row">
          <Search size={18} className="cmdk-search-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            className="cmdk-input"
            placeholder="Jump to page, search saved client profile, or run action..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
              } else if (e.key === "Enter" && items[selectedIndex]) {
                e.preventDefault();
                executeItem(items[selectedIndex]);
              } else if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              }
            }}
          />
          <button type="button" className="cmdk-close-btn" onClick={onClose} aria-label="Close quick jump">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="cmdk-list" ref={listRef} role="listbox">
          {items.length === 0 ? (
            <div className="cmdk-empty">No matching pages, profiles, or actions found.</div>
          ) : (
            items.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  data-index={idx}
                  role="option"
                  aria-selected={isSelected}
                  className={`cmdk-item${isSelected ? " selected" : ""}`}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => executeItem(item)}
                >
                  <span className="cmdk-item-icon" aria-hidden="true">
                    {item.kind === "profile" ? (
                      <User size={18} />
                    ) : item.kind === "preset" ? (
                      <span>{item.preset.icon}</span>
                    ) : item.kind === "topic" ? (
                      <Tag size={18} />
                    ) : item.kind === "matrimony" ? (
                      <Heart size={18} />
                    ) : (
                      item.icon
                    )}
                  </span>
                  <div className="cmdk-item-text">
                    <div className="cmdk-item-title">
                      <span>{item.title}</span>
                      <span className="cmdk-kind-pill">
                        {item.kind === "profile"
                          ? "Profile"
                          : item.kind === "preset"
                            ? "Preset"
                            : item.kind === "topic"
                              ? "Topic"
                              : item.kind === "matrimony"
                                ? "Matrimony"
                                : item.kind === "action"
                                  ? "Action"
                                  : "Page"}
                      </span>
                      {item.kind === "page" && item.badge && (
                        <span className="cmdk-badge">{item.badge}</span>
                      )}
                    </div>
                    <div className="cmdk-item-sub">{item.subtitle}</div>
                  </div>
                  {item.kind === "preset" && !item.preset.isBuiltIn ? (
                    <div className="cmdk-profile-actions">
                      <button
                        type="button"
                        className="cmdk-mini-btn"
                        title="Delete custom preset"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteCustomWorkspacePreset(item.preset.id);
                          setPresetVersion((v) => v + 1);
                        }}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                      <span className="cmdk-enter-hint">
                        Apply <ArrowRight size={13} aria-hidden="true" />
                      </span>
                    </div>
                  ) : item.kind === "profile" ? (
                    <div className="cmdk-profile-actions">
                      <button
                        type="button"
                        className="cmdk-mini-btn"
                        title="Open in Jataka Analyzer"
                        onClick={(e) => {
                          e.stopPropagation();
                          onClose();
                          openProfileInAnalyzer(item.profile, onSelectPage);
                        }}
                      >
                        <ListChecks size={13} aria-hidden="true" />
                        <span>Analyzer</span>
                      </button>
                      <button
                        type="button"
                        className="cmdk-mini-btn"
                        title={`Match as ${item.profile.gender === "Female" ? "Bride" : "Groom"}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onClose();
                          openProfileInMatch(item.profile, onSelectPage);
                        }}
                      >
                        <HeartHandshake size={13} aria-hidden="true" />
                        <span>Match</span>
                      </button>
                      <span className="cmdk-enter-hint">
                        Jataka <ArrowRight size={13} aria-hidden="true" />
                      </span>
                    </div>
                  ) : (
                    <span className="cmdk-enter-hint">
                      <ArrowRight size={14} aria-hidden="true" />
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="cmdk-footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
          <span><kbd>↵</kbd> Open</span>
          <span><kbd>Esc</kbd> Close</span>
          <span className="cmdk-footer-right"><kbd>Ctrl</kbd>+<kbd>K</kbd></span>
        </div>
      </div>
    </div>
  );
}
