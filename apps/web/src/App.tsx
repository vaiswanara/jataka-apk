import { lazy, Suspense, useState, useEffect, useRef, startTransition, type CSSProperties } from "react";
import HomePage from "./components/HomePage";
import AnnouncementModal from "./components/AnnouncementModal";
import Sidebar, { HamburgerIcon, type AppPageId } from "./components/Sidebar";
import { ArrowLeftRight, X } from "lucide-react";
import BottomStatusBar from "./components/BottomStatusBar";
import PWAInstallPrompt from "./components/PWAInstallPrompt";
import "./styles/splitWorkspace.css";
import { readAppSettings } from "./lib/settings";
import { PRIVACY_MODE_EVENT, readPrivacyMode } from "./lib/consultationNotes";
import { stashPendingWorkspacePreset, type WorkspacePreset } from "./lib/workspacePresets";
import { syncBroadcastMessages, markPopupDismissed, type BroadcastMessage } from "./lib/messages";
import { initGoogleDriveAutoSync } from "./lib/googleDriveSync";
import { hydrateStorageFromIndexedDb } from "./lib/indexedDbStore";
import { logger } from "./lib/logger";
import { APP_DISPLAY_NAME } from "./lib/appVersion";
import { hasUnreadChangelog, markChangelogSeen } from "./lib/changelog";
import { getPageSection, type NavigationSection } from "./lib/navigationSections";
import { isPageEnabled, usePageVisibility } from "./lib/pageVisibility";
import "./styles/jataka.css";
import "./styles/navigation.css";
import "./styles/dailyPanchanga.css";

const JatakaPage = lazy(() => import("./components/JatakaPage"));
const AdvancedSuitePage = lazy(() => import("./components/AdvancedSuitePage"));
const MarriageMatchingPage = lazy(() => import("./components/MarriageMatchingPage"));
const MatrimonyBookPage = lazy(() => import("./components/MatrimonyBookPage"));
const MatchFinderPage = lazy(() => import("./components/MatchFinderPage"));
const DailyPanchangaPage = lazy(() => import("./components/DailyPanchangaPage"));
const AstroClockPage = lazy(() => import("./components/AstroClockPage"));
const MuhurthaView = lazy(() => import("./components/MuhurthaView"));
const SunriseMuhurthaFinder = lazy(() => import("./components/SunriseMuhurthaFinder"));
const BirthDeathPage = lazy(() => import("./components/BirthDeathPage"));
const ProfilesPage = lazy(() => import("./components/ProfilesPage"));
const EpataPage = lazy(() => import("./components/EpataPage"));
const LiveClassesPage = lazy(() => import("./components/LiveClassesPage"));
const ToolsPage = lazy(() => import("./components/ToolsPage"));
const ResearchPage = lazy(() => import("./components/ResearchPage"));
const PrashnaPage = lazy(() => import("./components/PrashnaPage"));
const AstroTerminal = lazy(() => import("./components/AstroTerminal"));
const AstrologyFundamentalsPage = lazy(() => import("./components/AstrologyFundamentalsPage"));
const StudentLearningPage = lazy(() => import("./components/StudentLearningPage"));
const WhatsNewModal = lazy(() => import("./components/WhatsNewModal"));
const CommandPalette = lazy(() => import("./components/CommandPalette"));
const KeyboardShortcutsModal = lazy(() => import("./components/KeyboardShortcutsModal"));
const DashaGocharaLab = lazy(() => import("./components/DashaGocharaLab"));
const JatakaAnalyzerPage = lazy(() => import("./components/JatakaAnalyzerPage"));
const RuleStudioPage = lazy(() => import("./components/RuleStudioPage"));
import type { StudioPageModule } from "./components/RuleStudioPage";
const AboutMePage = lazy(() => import("./components/AboutMePage"));
const SupportPage = lazy(() => import("./components/SupportPage"));
const PrivacyPolicyPage = lazy(() => import("./components/PrivacyPolicyPage"));
const MessagesPage = lazy(() => import("./components/MessagesPage"));
const SPLIT_PANE_OPTIONS: Array<{ id: AppPageId; label: string }> = [
  { id: "jataka-analyzer", label: "Jataka Analyzer" },
  { id: "jataka", label: "Jataka" },
  { id: "prashna", label: "Prashna" },
  { id: "panchanga", label: "Daily Panchanga" },
  { id: "profiles", label: "Profiles" },
  { id: "dasha-gochara-lab", label: "Dasha Gochara Lab" },
  { id: "terminal", label: "AstroTerminal (CLI)" },
  { id: "match-finder", label: "Match Finder" },
  { id: "muhurtha-finder", label: "Muhurtha Finder" },
];

const NAVIGATION_SECTION_KEY = "ejataka-navigation-section";

function getHomeLinkSection(page: string | null): NavigationSection | undefined {
  if (page === "epata-home") return "epata";
  if (page === "jataka-home") return "jataka";
}

function PageLoading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timeout = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timeout);
  }, []);
  return (
    <div className="app-page-loading">
      <p role="status">{slow ? "This page is taking longer than expected." : "Loading page..."}</p>
      {slow && <button type="button" onClick={() => window.location.reload()}>Reload e-Jataka</button>}
    </div>
  );
}

function getInitialActivePage(): AppPageId {
  try {
    const params = new URLSearchParams(window.location.search);
    const p = params.get("page");
    if (p === "birth-death") return "birth-death";
    if (getHomeLinkSection(p)) return "home";
    if (p === "advanced-muhurtha" || p === "muhurtha-manual" || p === "muhurtha-analyzer") return "muhurtha";
    if (
      p === "home" ||
      p === "matching" ||
      p === "matrimony-book" ||
      p === "match-finder" ||
      p === "profiles" ||
      p === "book" ||
      p === "panchanga" ||
      p === "advanced-suite" ||
      p === "sankalpa" ||
      p === "astroclock" ||
      p === "clock" ||
      p === "muhurtha" ||
      p === "finder" ||
      p === "muhurtha-finder" ||
      p === "settings" ||
      p === "about" ||
      p === "privacy" ||
      p === "support" ||
      p === "messages" ||
      p === "epata" ||
      p === "live-classes" ||
      p === "tools" ||
      p === "research" ||
      p === "prashna" ||
      p === "terminal" ||
      p === "astrology-fundamentals" ||
      p === "student-learning" ||
      p === "chart-practice" ||
      p === "dasha-gochara-lab" ||
      p === "jataka-analyzer" ||
      p === "rule-studio" ||
      p === "jataka"
    ) {
      if (p === "clock") return "astroclock";
      if (p === "book") return "profiles";
      return p as AppPageId;
    }
    if (
      params.get("b_dob") ||
      params.get("g_dob") ||
      params.get("bride_dob") ||
      params.get("groom_dob")
    ) {
      return "matching";
    }
    if (params.get("profileUrl")) {
      return "jataka-analyzer";
    }
    if (params.get("dob") || params.get("name")) {
      return "jataka";
    }
  } catch { }

  try {
    const settings = readAppSettings();
    if (settings.defaultLandingPage) {
      return settings.defaultLandingPage;
    }
  } catch { }

  return "home";
}

export default function App() {
  const [activePage, setActivePage] = useState<AppPageId>(getInitialActivePage);
  const pageHistoryRef = useRef<AppPageId[]>([]);
  const pageVisibility = usePageVisibility();

  useEffect(() => {
    if (!isPageEnabled(activePage, pageVisibility)) {
      setActivePage("home");
    }
  }, [activePage, pageVisibility]);
  const [matchingReturnPage, setMatchingReturnPage] = useState<AppPageId | null>(null);
  const [isWhatsNewOpen, setIsWhatsNewOpen] = useState(false);
  const [hasUnreadUpdates, setHasUnreadUpdates] = useState(hasUnreadChangelog);
  const [ruleStudioPage, setRuleStudioPage] = useState<StudioPageModule>("jataka-analyzer");
  const [navigationSection, setNavigationSection] = useState<NavigationSection>(() => {
    const initialSection = getPageSection(activePage);
    if (initialSection !== "shared") return initialSection;
    try {
      const homeLinkSection = getHomeLinkSection(new URLSearchParams(window.location.search).get("page"));
      if (homeLinkSection) return homeLinkSection;
      return localStorage.getItem(NAVIGATION_SECTION_KEY) === "epata" ? "epata" : "jataka";
    } catch {
      return "jataka";
    }
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [splitPage, setSplitPage] = useState<AppPageId | null>(null);
  const [splitRatio, setSplitRatio] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem("ejataka-split-ratio"));
      return Number.isFinite(saved) && saved >= 25 && saved <= 75 ? saved : 50;
    } catch {
      return 50;
    }
  });
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const splitLayoutRef = useRef<HTMLDivElement>(null);

  const updateSplitRatio = (pct: number) => {
    const clamped = Math.min(75, Math.max(25, Math.round(pct * 10) / 10));
    setSplitRatio(clamped);
    try {
      localStorage.setItem("ejataka-split-ratio", String(clamped));
    } catch { /* ignore */ }
  };

  useEffect(() => {
    if (!isDraggingSplit) return;
    const onPointerMove = (e: PointerEvent) => {
      const el = splitLayoutRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      updateSplitRatio(((e.clientX - rect.left) / rect.width) * 100);
    };
    const onPointerUp = () => setIsDraggingSplit(false);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [isDraggingSplit]);
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)").matches : true,
  );

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => {
      setIsDesktopViewport(mq.matches);
      if (!mq.matches) {
        setSplitPage(null);
      }
    };
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  const [isPrivacyMode, setIsPrivacyMode] = useState<boolean>(readPrivacyMode);

  useEffect(() => {
    const syncPrivacy = () => setIsPrivacyMode(readPrivacyMode());
    window.addEventListener(PRIVACY_MODE_EVENT, syncPrivacy);
    const handleToggleSplitView = () => {
    if (!isDesktopViewport) return;
    setSplitPage((prev) => {
      if (prev) return null;
      return activePage === "jataka-analyzer" ? "jataka" : "jataka-analyzer";
    });
  };

  const handleSwapSplitPanes = () => {
    if (!splitPage || !isDesktopViewport) return;
    const prevMain = activePage;
    setActivePage(splitPage);
    setSplitPage(prevMain);
  };

  const handleApplyWorkspacePreset = (preset: WorkspacePreset) => {
    handleSelectPage(preset.page);
    setSplitPage(isDesktopViewport ? (preset.splitPage ?? null) : null);
    stashPendingWorkspacePreset(preset);
  };

  return () => window.removeEventListener(PRIVACY_MODE_EVENT, syncPrivacy);
  }, []);
  const [isDesktopSidebarHidden, setIsDesktopSidebarHidden] = useState<boolean>(() => {
    try {
      return localStorage.getItem("ejataka_desktop_sidebar_hidden") === "1";
    } catch {
      return false;
    }
  });

  const handleToggleDesktopSidebar = () => {
    setIsDesktopSidebarHidden((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("ejataka_desktop_sidebar_hidden", next ? "1" : "0");
      } catch { }
      return next;
    });
  };
  const [activeAnnouncement, setActiveAnnouncement] = useState<BroadcastMessage | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(NAVIGATION_SECTION_KEY, navigationSection);
    } catch { }
  }, [navigationSection]);

  // Sync broadcast messages and check for new announcements on mount & when coming online
  useEffect(() => {
    const checkAnnouncements = async () => {
      try {
        const res = await syncBroadcastMessages();
        if (res.popupMessage) {
          setActiveAnnouncement(res.popupMessage);
        }
      } catch { }
    };

    void checkAnnouncements();
    const runRemoteSync = () => void import("./lib/remotePresets").then((m) => m.syncRemotePresets());
    runRemoteSync();
    void hydrateStorageFromIndexedDb().finally(() => {
      initGoogleDriveAutoSync();
    });

    const handleOnline = () => {
      void checkAnnouncements();
      runRemoteSync();
    };

    window.addEventListener("online", handleOnline);
    const handleToggleSplitView = () => {
    if (!isDesktopViewport) return;
    setSplitPage((prev) => {
      if (prev) return null;
      return activePage === "jataka-analyzer" ? "jataka" : "jataka-analyzer";
    });
  };

  const handleSwapSplitPanes = () => {
    if (!splitPage || !isDesktopViewport) return;
    const prevMain = activePage;
    setActivePage(splitPage);
    setSplitPage(prevMain);
  };

  const handleApplyWorkspacePreset = (preset: WorkspacePreset) => {
    handleSelectPage(preset.page);
    setSplitPage(isDesktopViewport ? (preset.splitPage ?? null) : null);
    stashPendingWorkspacePreset(preset);
  };

  return () => window.removeEventListener("online", handleOnline);
  }, []);

  // Global keyboard shortcuts: Ctrl+K / Cmd+K (Command Palette), Ctrl+` or F2 (Terminal)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
        return;
      }
      if (e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT" && !target?.isContentEditable) {
          e.preventDefault();
          setIsShortcutsOpen((prev) => !prev);
          return;
        }
      }
      if (e.key === "Escape" && isShortcutsOpen) {
        setIsShortcutsOpen(false);
        return;
      }
      if ((e.ctrlKey && e.key === "`") || e.key === "F2") {
        e.preventDefault();
        if (activePage === "terminal") {
          setActivePage("home");
        } else {
          setNavigationSection("jataka");
          setActivePage("terminal");
        }
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    const handleToggleSplitView = () => {
    if (!isDesktopViewport) return;
    setSplitPage((prev) => {
      if (prev) return null;
      return activePage === "jataka-analyzer" ? "jataka" : "jataka-analyzer";
    });
  };

  const handleSwapSplitPanes = () => {
    if (!splitPage || !isDesktopViewport) return;
    const prevMain = activePage;
    setActivePage(splitPage);
    setSplitPage(prevMain);
  };

  const handleApplyWorkspacePreset = (preset: WorkspacePreset) => {
    handleSelectPage(preset.page);
    setSplitPage(isDesktopViewport ? (preset.splitPage ?? null) : null);
    stashPendingWorkspacePreset(preset);
  };

  return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [activePage, isShortcutsOpen]);

  useEffect(() => {
    const handleNativeBack = (event: Event) => {
      if (isShortcutsOpen) {
        setIsShortcutsOpen(false);
        event.preventDefault();
        return;
      }
      if (isSidebarOpen) {
        setIsSidebarOpen(false);
        event.preventDefault();
        return;
      }
      const openDialog = document.querySelector("[role='dialog']");
      if (openDialog) {
        const closeBtn = openDialog.querySelector<HTMLElement>(
          ".print-action-close, [aria-label*='Close' i], [aria-label*='Dismiss' i]",
        );
        if (closeBtn) {
          closeBtn.click();
        } else {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        }
        event.preventDefault();
        return;
      }
      const previousPage = pageHistoryRef.current.pop();
      if (previousPage && previousPage !== activePage) {
        const prevSection = getPageSection(previousPage);
        startTransition(() => {
          if (prevSection !== "shared") setNavigationSection(prevSection);
          setActivePage(previousPage);
        });
        event.preventDefault();
        return;
      }
      if (activePage !== "home") {
        startTransition(() => {
          setActivePage("home");
        });
        event.preventDefault();
      }
    };
    window.addEventListener("ejataka:native-back", handleNativeBack);
    return () => window.removeEventListener("ejataka:native-back", handleNativeBack);
  }, [activePage, isShortcutsOpen, isSidebarOpen]);

  const handleDismissAnnouncement = () => {
    if (activeAnnouncement) {
      markPopupDismissed(activeAnnouncement.id);
    }
    setActiveAnnouncement(null);
  };

  const handleOpenMessagesFromPopup = () => {
    if (activeAnnouncement) {
      markPopupDismissed(activeAnnouncement.id);
    }
    setActiveAnnouncement(null);
    handleSelectPage("messages");
  };

  // App-wide theme state synced with localStorage
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try {
      const saved = localStorage.getItem("ejataka-theme");
      return saved === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("ejataka-theme", theme);
    } catch { }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  const handleSelectSection = (section: NavigationSection) => {
    startTransition(() => {
      setNavigationSection(section);
    });
  };

  const handleSelectPage = (pageId: AppPageId) => {
    if (pageId !== activePage) {
      pageHistoryRef.current = [...pageHistoryRef.current.slice(-19), activePage];
    }
    if (pageId !== "matching") {
      setMatchingReturnPage(null);
    }
    const pageSection = getPageSection(pageId);
    if (pageId === "sankalpa") {
      window.dispatchEvent(new CustomEvent("ejataka-open-sankalpa"));
    }
    startTransition(() => {
      if (pageSection !== "shared") setNavigationSection(pageSection);
      setActivePage(pageId);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
    logger.activity("Navigation", `Navigated to ${pageId}`);
  };

  const handleToggleSidebar = () => {
    setIsSidebarOpen((prev) => !prev);
  };

  const handleCloseSidebar = () => {
    setIsSidebarOpen(false);
  };

  const handleOpenSidebar = () => {
    setIsSidebarOpen(true);
  };

  const handleOpenWhatsNew = () => {
    setIsWhatsNewOpen(true);
    markChangelogSeen();
    setHasUnreadUpdates(false);
  };

  const handleToggleSplitView = () => {
    if (!isDesktopViewport) return;
    setSplitPage((prev) => {
      if (prev) return null;
      return activePage === "jataka-analyzer" ? "jataka" : "jataka-analyzer";
    });
  };

  const handleSwapSplitPanes = () => {
    if (!splitPage || !isDesktopViewport) return;
    const prevMain = activePage;
    setActivePage(splitPage);
    setSplitPage(prevMain);
  };

  const handleApplyWorkspacePreset = (preset: WorkspacePreset) => {
    handleSelectPage(preset.page);
    setSplitPage(isDesktopViewport ? (preset.splitPage ?? null) : null);
    stashPendingWorkspacePreset(preset);
  };

  return (
    <div className={`app-root ${theme}${isDesktopSidebarHidden ? " desktop-sidebar-hidden" : ""}${isPrivacyMode ? " ejataka-privacy-mode" : ""}`}>
      {/* Sidebar Drawer Navigation */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={handleCloseSidebar}
        onToggleDesktopSidebar={handleToggleDesktopSidebar}
        activePage={activePage}
        onSelectPage={handleSelectPage}
        navigationSection={navigationSection}
        onSelectSection={handleSelectSection}
        theme={theme}
        onToggleTheme={toggleTheme}
        hasUnreadUpdates={hasUnreadUpdates}
        onOpenWhatsNew={handleOpenWhatsNew}
        isSplitOpen={Boolean(splitPage)}
        onToggleSplitView={isDesktopViewport ? handleToggleSplitView : undefined}
      />

      {isDesktopSidebarHidden && (
        <button
          type="button"
          className="desktop-sidebar-reopen-btn"
          onClick={handleToggleDesktopSidebar}
          aria-label="Show sidebar"
          title="Show sidebar"
        >
          <HamburgerIcon />
        </button>
      )}

      {/* Main Page Content with clearance for Bottom Status Bar */}
      <div className={`app-content-wrapper${activePage === "muhurtha-finder" ? " finder-app-content" : ""}`}>
        <div
          ref={splitLayoutRef}
          className={isDesktopViewport && splitPage ? "app-split-layout" : undefined}
          style={
            isDesktopViewport && splitPage
              ? ({ ["--split-left-pct" as string]: `${splitRatio}%` } as CSSProperties)
              : undefined
          }
        >
          <div className={isDesktopViewport && splitPage ? "split-pane-left" : undefined}>
        <Suspense fallback={<PageLoading />}>
          {activePage === "home" && (
            <HomePage
              theme={theme}
              onNavigatePage={handleSelectPage}
              onOpenSidebar={handleOpenSidebar}
              navigationSection={navigationSection}
              onSelectSection={handleSelectSection}
              onOpenWhatsNew={handleOpenWhatsNew}
              hasUnreadUpdates={hasUnreadUpdates}
            />
          )}

          {activePage === "jataka" && (
            <JatakaPage
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenSidebar={handleOpenSidebar}
            />
          )}

          {activePage === "epata" && (
            <EpataPage
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenSidebar={handleOpenSidebar}
            />
          )}
          {activePage === "live-classes" && <LiveClassesPage />}
          {activePage === "tools" && <ToolsPage />}
          {activePage === "research" && <ResearchPage />}
          {activePage === "muhurtha-finder" && (
            <SunriseMuhurthaFinder
              embedded
              onOpenRuleStudio={() => {
                setRuleStudioPage("muhurtha-finder");
                handleSelectPage("rule-studio");
              }}
            />
          )}
          {activePage === "birth-death" && <BirthDeathPage />}

          {activePage === "matching" && (
            <MarriageMatchingPage
              theme={theme}
              onOpenSidebar={handleOpenSidebar}
              onBackToMatrimonyBook={
                matchingReturnPage === "matrimony-book"
                  ? () => {
                      const url = new URL(window.location.href);
                      url.searchParams.set("page", "matrimony-book");
                      [
                        "b_name", "b_dob", "b_tob", "b_city", "b_place", "b_lat", "b_lon", "b_tz",
                        "g_name", "g_dob", "g_tob", "g_city", "g_place", "g_lat", "g_lon", "g_tz",
                      ].forEach((k) => url.searchParams.delete(k));
                      window.history.replaceState({}, "", url.toString());
                      handleSelectPage("matrimony-book");
                    }
                  : undefined
              }
            />
          )}

          {activePage === "matrimony-book" && (
            <MatrimonyBookPage
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenSidebar={handleOpenSidebar}
              onNavigatePage={(pageId) => {
                if (pageId === "matching") {
                  setMatchingReturnPage("matrimony-book");
                }
                handleSelectPage(pageId);
              }}
            />
          )}

          {activePage === "match-finder" && (
            <MatchFinderPage
              theme={theme}
              onOpenSidebar={handleOpenSidebar}
              onNavigatePage={handleSelectPage}
              onOpenRuleStudio={() => {
                setRuleStudioPage("match-finder");
                handleSelectPage("rule-studio");
              }}
            />
          )}

          {activePage === "profiles" && (
            <ProfilesPage
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenSidebar={handleOpenSidebar}
              onNavigatePage={handleSelectPage}
            />
          )}

          {(activePage === "panchanga" || activePage === "sankalpa") && (
            <DailyPanchangaPage
              key={activePage}
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenSidebar={handleOpenSidebar}
              onNavigatePage={handleSelectPage}
              initialTab={activePage === "sankalpa" ? "sandhya" : "panchanga"}
              initialOpenSankalpa={activePage === "sankalpa"}
            />
          )}

          {activePage === "astroclock" && (
            <AstroClockPage
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenSidebar={handleOpenSidebar}
            />
          )}

          {activePage === "muhurtha" && (
            <MuhurthaView
              key="muhurtha"
              initialSubView="muhurtha"
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenSidebar={handleOpenSidebar}
            />
          )}

          {activePage === "finder" && (
            <MuhurthaView
              key="finder"
              initialSubView="muhurtha"
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenSidebar={handleOpenSidebar}
            />
          )}

          {activePage === "settings" && (
            <MuhurthaView
              key="settings"
              initialSubView="settings"
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenSidebar={handleOpenSidebar}
            />
          )}

          {activePage === "messages" && (
            <MessagesPage
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenSidebar={handleOpenSidebar}
              onNavigatePage={handleSelectPage}
            />
          )}

          {activePage === "about" && (
            <AboutMePage
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenSidebar={handleOpenSidebar}
            />
          )}

          {activePage === "privacy" && (
            <PrivacyPolicyPage
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenSidebar={handleOpenSidebar}
              onNavigatePage={handleSelectPage}
            />
          )}

          {activePage === "support" && (
            <SupportPage
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenSidebar={handleOpenSidebar}
            />
          )}

          {activePage === "prashna" && (
            <PrashnaPage
              theme={theme}
            />
          )}

          {activePage === "terminal" && (
            <AstroTerminal
              onNavigatePage={handleSelectPage}
              onOpenSidebar={handleOpenSidebar}
            />
          )}

          {activePage === "astrology-fundamentals" && <AstrologyFundamentalsPage />}
          {activePage === "student-learning" && <StudentLearningPage />}
          {activePage === "chart-practice" && <StudentLearningPage practice />}
          {activePage === "dasha-gochara-lab" && <DashaGocharaLab />}
          {activePage === "advanced-suite" && <AdvancedSuitePage />}

          {activePage === "jataka-analyzer" && (
            <JatakaAnalyzerPage
              onOpenRuleStudio={() => {
                setRuleStudioPage("jataka-analyzer");
                handleSelectPage("rule-studio");
              }}
            />
          )}
          {activePage === "rule-studio" && (
            <RuleStudioPage
              initialPage={ruleStudioPage}
              onBack={(page) => handleSelectPage(page)}
            />
          )}

        </Suspense>
          </div>

          {isDesktopViewport && splitPage && (
            <>
              <div
                className={`split-resizer${isDraggingSplit ? " dragging" : ""}`}
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize split panes (double-click to reset 50/50)"
                title="Drag to resize panes • Double-click to reset 50/50"
                onPointerDown={(e) => {
                  e.preventDefault();
                  setIsDraggingSplit(true);
                }}
                onDoubleClick={() => updateSplitRatio(50)}
              />
              <aside className="split-pane-right" aria-label="Secondary Split Workspace">
              <div className="split-pane-toolbar">
                <span className="split-pane-label">Split</span>
                <select
                  className="split-pane-select"
                  aria-label="Select right pane tool"
                  value={splitPage}
                  onChange={(e) => setSplitPage(e.target.value as AppPageId)}
                >
                  {SPLIT_PANE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="split-pane-btn"
                  onClick={handleSwapSplitPanes}
                  title="Swap Left & Right Panes"
                >
                  <ArrowLeftRight size={13} aria-hidden="true" />
                  <span>Swap</span>
                </button>
                <button
                  type="button"
                  className="split-pane-btn"
                  onClick={() => updateSplitRatio(50)}
                  title="Reset pane widths to 50% / 50%"
                >
                  <span>{Math.round(splitRatio)}/{Math.round(100 - splitRatio)}</span>
                </button>
                <button
                  type="button"
                  className="split-pane-btn split-pane-close"
                  onClick={() => setSplitPage(null)}
                  title="Close Split Workspace"
                  aria-label="Close Split Workspace"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
              <Suspense fallback={<PageLoading />}>
                {splitPage === "jataka" && (
                  <JatakaPage theme={theme} onToggleTheme={toggleTheme} onOpenSidebar={handleOpenSidebar} />
                )}
                {splitPage === "jataka-analyzer" && (
                  <JatakaAnalyzerPage
                    onOpenRuleStudio={() => {
                      setRuleStudioPage("jataka-analyzer");
                      handleSelectPage("rule-studio");
                    }}
                  />
                )}
                {splitPage === "prashna" && <PrashnaPage theme={theme} />}
                {splitPage === "panchanga" && (
                  <DailyPanchangaPage theme={theme} onToggleTheme={toggleTheme} onOpenSidebar={handleOpenSidebar} />
                )}
                {splitPage === "profiles" && (
                  <ProfilesPage theme={theme} onToggleTheme={toggleTheme} onOpenSidebar={handleOpenSidebar} onNavigatePage={handleSelectPage} />
                )}
                {splitPage === "dasha-gochara-lab" && <DashaGocharaLab />}
                {splitPage === "terminal" && (
                  <AstroTerminal onNavigatePage={handleSelectPage} onOpenSidebar={handleOpenSidebar} />
                )}
                {splitPage === "match-finder" && (
                  <MatchFinderPage
                    onOpenRuleStudio={() => {
                      setRuleStudioPage("match-finder");
                      handleSelectPage("rule-studio");
                    }}
                  />
                )}
                {splitPage === "muhurtha-finder" && (
                  <SunriseMuhurthaFinder
                    embedded
                    onOpenRuleStudio={() => {
                      setRuleStudioPage("muhurtha-finder");
                      handleSelectPage("rule-studio");
                    }}
                  />
                )}
              </Suspense>
            </aside>
            </>
          )}
        </div>

        {/* Global Footer placed at bottom of page content */}
        <footer className="app-global-footer">
          <div className="app-global-footer-inner">
            <div className="app-footer-brand">
              <img
                src="./logo.png"
                alt="e-Jataka"
                className="app-footer-logo"
                width={18}
                height={18}
              />
              <span>{APP_DISPLAY_NAME}</span>
              <span className="app-footer-dot">•</span>
              <span>Calculations run on your device</span>
            </div>
            <div className="app-footer-links">
              <button
                type="button"
                className="app-footer-link-btn"
                onClick={() => handleSelectPage("privacy")}
                title="View Privacy Policy (Zero Data Collection)"
              >
                🔒 Privacy Policy
              </button>
              <span className="app-footer-dot">•</span>
              <button
                type="button"
                className="app-footer-link-btn"
                onClick={() => handleSelectPage("about")}
              >
                👤 About Me
              </button>
              <span className="app-footer-dot">•</span>
              <button
                type="button"
                className="app-footer-link-btn"
                onClick={() => handleSelectPage("support")}
              >
                🤝 Support
              </button>
            </div>
          </div>
        </footer>
      </div>

      <BottomStatusBar
        activePage={activePage}
        navigationSection={navigationSection}
        onSelectPage={handleSelectPage}
        onToggleSidebar={handleToggleSidebar}
        isSidebarOpen={isSidebarOpen}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
      />

      {isCommandPaletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            isOpen={isCommandPaletteOpen}
            onClose={() => setIsCommandPaletteOpen(false)}
            onSelectPage={handleSelectPage}
            theme={theme}
            onToggleTheme={toggleTheme}
            onToggleDesktopSidebar={handleToggleDesktopSidebar}
            onOpenWhatsNew={handleOpenWhatsNew}
            activePage={activePage}
            splitPage={splitPage}
            isDesktopViewport={isDesktopViewport}
            isSplitOpen={Boolean(splitPage)}
            onToggleSplitView={isDesktopViewport ? handleToggleSplitView : undefined}
            onApplyWorkspacePreset={handleApplyWorkspacePreset}
            onOpenShortcuts={() => setIsShortcutsOpen(true)}
          />
        </Suspense>
      )}

      {isShortcutsOpen && (
        <Suspense fallback={null}>
          <KeyboardShortcutsModal
            isOpen={isShortcutsOpen}
            onClose={() => setIsShortcutsOpen(false)}
          />
        </Suspense>
      )}

      {/* PWA Install Prompt for Android & iOS */}
      <PWAInstallPrompt />

      {/* Broadcast Announcement Popup Modal */}
      <AnnouncementModal
        message={activeAnnouncement}
        onClose={handleDismissAnnouncement}
        onNavigateToMessages={handleOpenMessagesFromPopup}
      />

      {/* What's New Changelog Modal */}
      {isWhatsNewOpen && (
        <Suspense fallback={null}>
          <WhatsNewModal
            isOpen={isWhatsNewOpen}
            onClose={() => setIsWhatsNewOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
