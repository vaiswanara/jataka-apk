import { useState, useEffect } from "react";
import JatakaPage from "./components/JatakaPage";
import MarriageMatchingPage from "./components/MarriageMatchingPage";
import DailyPanchangaPage from "./components/DailyPanchangaPage";
import AstroClockPage from "./components/AstroClockPage";
import MuhurthaView from "./components/MuhurthaView";
import AboutMePage from "./components/AboutMePage";
import SupportPage from "./components/SupportPage";
import PrivacyPolicyPage from "./components/PrivacyPolicyPage";
import ProfilesPage from "./components/ProfilesPage";
import HomePage from "./components/HomePage";
import MessagesPage from "./components/MessagesPage";
import EpataPage from "./components/EpataPage";
import PrashnaPage from "./components/PrashnaPage";
import AstroTerminal from "./components/AstroTerminal";
import AnnouncementModal from "./components/AnnouncementModal";
import Sidebar, { type AppPageId } from "./components/Sidebar";
import BottomStatusBar from "./components/BottomStatusBar";
import PWAInstallPrompt from "./components/PWAInstallPrompt";
import SplashScreen from "./components/SplashScreen";
import { readAppSettings } from "./lib/settings";
import { syncBroadcastMessages, markPopupDismissed, type BroadcastMessage } from "./lib/messages";
import { logger } from "./lib/logger";
import "./styles/jataka.css";
import "./styles/navigation.css";
import "./styles/dailyPanchanga.css";

function getInitialActivePage(): AppPageId {
  try {
    const params = new URLSearchParams(window.location.search);
    const p = params.get("page");
    if (
      p === "home" ||
      p === "matching" ||
      p === "profiles" ||
      p === "book" ||
      p === "panchanga" ||
      p === "sankalpa" ||
      p === "astroclock" ||
      p === "clock" ||
      p === "muhurtha" ||
      p === "finder" ||
      p === "settings" ||
      p === "about" ||
      p === "privacy" ||
      p === "support" ||
      p === "messages" ||
      p === "epata" ||
      p === "prashna" ||
      p === "terminal" ||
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
    if (params.get("dob") || params.get("name")) {
      return "jataka";
    }
  } catch {}

  try {
    const settings = readAppSettings();
    if (settings.defaultLandingPage) {
      return settings.defaultLandingPage;
    }
  } catch {}

  return "home";
}

export default function App() {
  const [activePage, setActivePage] = useState<AppPageId>(getInitialActivePage);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeAnnouncement, setActiveAnnouncement] = useState<BroadcastMessage | null>(null);

  // Sync broadcast messages and check for new announcements on mount & when coming online
  useEffect(() => {
    const checkAnnouncements = async () => {
      try {
        const res = await syncBroadcastMessages();
        if (res.popupMessage) {
          setActiveAnnouncement(res.popupMessage);
        }
      } catch {}
    };

    void checkAnnouncements();

    const handleOnline = () => {
      void checkAnnouncements();
    };

    window.addEventListener("online", handleOnline);

    // Global keyboard shortcut to toggle Terminal: Ctrl + ` or F2
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey && e.key === "`") || e.key === "F2") {
        e.preventDefault();
        setActivePage((curr) => (curr === "terminal" ? "home" : "terminal"));
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, []);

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
    } catch {}
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  const handleSelectPage = (pageId: AppPageId) => {
    setActivePage(pageId);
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

  return (
    <div className={`app-root ${theme}`}>
      {/* Sidebar Drawer Navigation */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={handleCloseSidebar}
        activePage={activePage}
        onSelectPage={handleSelectPage}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {/* Main Page Content with clearance for Bottom Status Bar */}
      <div className="app-content-wrapper">
        {activePage === "home" && (
          <HomePage
            theme={theme}
            onNavigatePage={handleSelectPage}
            onOpenSidebar={handleOpenSidebar}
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

        {activePage === "matching" && (
          <MarriageMatchingPage
            theme={theme}
            onOpenSidebar={handleOpenSidebar}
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
            initialSubView="finder"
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

        {/* Global Footer placed at bottom of page content */}
        <footer className="app-global-footer">
          <div className="app-global-footer-inner">
            <div className="app-footer-brand">
              <img src="./logo.png" alt="e-Jataka" className="app-footer-logo" />
              <span>e-Jataka 1.0</span>
              <span className="app-footer-dot">•</span>
              <span>100% Client-Side & Offline</span>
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

      {/* Andamaina Status Bar (Bottom bar) */}
      <BottomStatusBar
        activePage={activePage}
        onSelectPage={handleSelectPage}
        onToggleSidebar={handleToggleSidebar}
        isSidebarOpen={isSidebarOpen}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {/* PWA Install Prompt for Android & iOS */}
      <PWAInstallPrompt />

      {/* 3-Second App Splash Screen */}
      <SplashScreen duration={3000} />

      {/* Broadcast Announcement Popup Modal */}
      <AnnouncementModal
        message={activeAnnouncement}
        onClose={handleDismissAnnouncement}
        onNavigateToMessages={handleOpenMessagesFromPopup}
      />
    </div>
  );
}
