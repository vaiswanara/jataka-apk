import { type AppPageId } from "./Sidebar";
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
  const handleHardRefresh = () => {
    try {
      if ("caches" in window) {
        caches.keys().then((names) => {
          names.forEach((name) => caches.delete(name));
        });
      }
    } catch {}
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
      title: "Panchanga",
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

        {/* Footer Disclaimer & Links */}
        <footer className="home-footer-disclaimer">
          <p className="home-disclaimer-text">
            <strong>Disclaimer:</strong> This application is purely for Educational Purposes Only — Not for Commercial Use.
          </p>
          <div className="home-footer-links-row">
            <button
              type="button"
              className="home-footer-link-btn"
              onClick={() => onNavigatePage("privacy")}
            >
              Privacy Policy
            </button>
            <span>•</span>
            <button
              type="button"
              className="home-footer-link-btn"
              onClick={() => onNavigatePage("about")}
            >
              About Me
            </button>
            <span>•</span>
            <button
              type="button"
              className="home-footer-link-btn"
              onClick={() => onNavigatePage("support")}
            >
              Support
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
}
