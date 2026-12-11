import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkFrontmatter from "remark-frontmatter";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import {
  AlertCircle,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  List,
  Maximize,
  Minimize,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Type,
  X,
} from "lucide-react";
import type { Lesson } from "../../lib/epata";
import {
  extractTocHeadings,
  obsidianSanitizeSchema,
  rehypeUnicodeSlug,
  remarkHardBreaks,
  remarkObsidianCallouts,
  remarkObsidianHighlight,
  remarkObsidianWikiLinks,
  type TocHeading,
} from "./markdownExtensions";
import {
  applySearchHighlights,
  clearSearchHighlights,
  DEFAULT_MD_PREFS,
  fetchMarkdownDocument,
  getMarkdownDocKey,
  isSafeLinkUrl,
  readMarkdownBookmarks,
  readMarkdownPrefs,
  readMarkdownProgress,
  resolveRelativeResourceUrl,
  saveMarkdownBookmarks,
  saveMarkdownPrefs,
  saveMarkdownProgress,
  type MarkdownBookmark,
  type MarkdownFontOption,
  type MarkdownHighlightColor,
  type MarkdownLineHeight,
  type MarkdownReaderPrefs,
  type MarkdownReadingMode,
  type MarkdownTheme,
  type MarkdownWidth,
} from "./markdownReaderUtils";
import "./markdown-reader.css";

export interface MarkdownReaderModalProps {
  isOpen: boolean;
  markdownUrl: string;
  title: string;
  lesson?: Lesson | null;
  allLessons?: Lesson[];
  onOpenLesson?: (lesson: Lesson) => void;
  onClose: () => void;
}

interface MarkdownProseViewProps {
  content: string;
  markdownUrl: string;
  allLessons: Lesson[];
  onNavigateHeading: (id: string) => void;
  onOpenLesson?: (lesson: Lesson) => void;
}

const LINE_HEIGHT_MAP: Record<MarkdownLineHeight, number> = {
  compact: 1.5,
  normal: 1.72,
  relaxed: 1.98,
};

const HIGHLIGHT_SWATCHES: Array<{ id: MarkdownHighlightColor; hex: string; label: string }> = [
  { id: "red", hex: "#c62828", label: "Red" },
  { id: "blue", hex: "#1565c0", label: "Blue" },
  { id: "green", hex: "#1b5e20", label: "Green" },
  { id: "orange", hex: "#c2410c", label: "Orange" },
  { id: "purple", hex: "#6b21a8", label: "Purple" },
];

/**
 * Memoized Markdown renderer so theme, font size, width, and line-height changes
 * do not re-parse the Markdown AST.
 */
const MarkdownProseView = React.memo(function MarkdownProseView({
  content,
  markdownUrl,
  allLessons,
  onNavigateHeading,
  onOpenLesson,
}: MarkdownProseViewProps) {
  const remarkPlugins = useMemo(
    () => [
      remarkFrontmatter,
      remarkGfm,
      remarkHardBreaks,
      remarkObsidianHighlight,
      remarkObsidianCallouts,
      [remarkObsidianWikiLinks, { lessons: allLessons }] as any,
    ],
    [allLessons]
  );

  const rehypePlugins = useMemo(
    () => [rehypeRaw, [rehypeSanitize, obsidianSanitizeSchema] as any, rehypeUnicodeSlug],
    []
  );

  const components = useMemo(
    () => ({
      a: ({ href, children, ...props }: any) => {
        const rawHref = typeof href === "string" ? href : "";
        if (!isSafeLinkUrl(rawHref)) {
          return <span>{children}</span>;
        }
        const resolved = resolveRelativeResourceUrl(rawHref, markdownUrl);

        if (resolved.startsWith("#")) {
          const targetId = decodeURIComponent(resolved.slice(1));
          return (
            <a
              {...props}
              href={resolved}
              onClick={(e) => {
                e.preventDefault();
                onNavigateHeading(targetId);
              }}
            >
              {children}
            </a>
          );
        }

        // Check if link points to another published Markdown lesson
        const [cleanHref, hashPart] = resolved.split("#");
        const matchedLesson = allLessons.find(
          (l) => l.markdownUrl && l.markdownUrl === cleanHref
        );
        if (matchedLesson && onOpenLesson && !hashPart) {
          return (
            <a
              {...props}
              href={resolved}
              onClick={(e) => {
                e.preventDefault();
                onOpenLesson(matchedLesson);
              }}
            >
              {children}
            </a>
          );
        }

        return (
          <a {...props} href={resolved} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        );
      },
      img: ({ src, alt, ...props }: any) => {
        const rawSrc = typeof src === "string" ? src : "";
        const resolved = resolveRelativeResourceUrl(rawSrc, markdownUrl);
        if (!isSafeLinkUrl(resolved)) return null;
        return <img {...props} src={resolved} alt={alt || ""} loading="lazy" />;
      },
      blockquote: ({ children, ...props }: any) => {
        const calloutType = props["data-callout"] || props.dataCallout;
        const calloutTitle = props["data-callout-title"] || props.dataCalloutTitle;
        if (calloutType) {
          return (
            <blockquote className="md-callout" data-callout={calloutType}>
              <div className="md-callout-header">{calloutTitle || calloutType}</div>
              {children}
            </blockquote>
          );
        }
        return <blockquote {...props}>{children}</blockquote>;
      },
    }),
    [markdownUrl, allLessons, onNavigateHeading, onOpenLesson]
  );

  return (
    <ReactMarkdown
      remarkPlugins={remarkPlugins}
      rehypePlugins={rehypePlugins}
      components={components}
    >
      {content}
    </ReactMarkdown>
  );
});

export function MarkdownReaderModal({
  isOpen,
  markdownUrl,
  title,
  lesson,
  allLessons = [],
  onOpenLesson,
  onClose,
}: MarkdownReaderModalProps) {
  const [prefs, setPrefs] = useState<MarkdownReaderPrefs>(readMarkdownPrefs);
  const [content, setContent] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [fromCache, setFromCache] = useState<boolean>(false);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const [controlsVisible, setControlsVisible] = useState<boolean>(false);
  const [tocOpen, setTocOpen] = useState<boolean>(false);
  const [tocTab, setTocTab] = useState<"toc" | "bookmarks">("toc");
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeMatchIdx, setActiveMatchIdx] = useState<number>(0);
  const [totalMatches, setTotalMatches] = useState<number>(0);

  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [activeHeadingId, setActiveHeadingId] = useState<string>("");
  const [bookmarks, setBookmarks] = useState<MarkdownBookmark[]>([]);

  // Page Turn mode state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [pageStageWidth, setPageStageWidth] = useState<number>(800);
  const [turnAnim, setTurnAnim] = useState<"next" | "prev" | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const pageStageRef = useRef<HTMLDivElement>(null);
  const pageColumnsRef = useRef<HTMLDivElement>(null);
  const pointerStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const proseRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const hasRestoredScrollRef = useRef<boolean>(false);

  const docKey = useMemo(
    () => getMarkdownDocKey(markdownUrl, lesson?.id),
    [markdownUrl, lesson?.id]
  );

  const headings: TocHeading[] = useMemo(() => extractTocHeadings(content), [content]);

  // Persist preferences whenever they change
  useEffect(() => {
    saveMarkdownPrefs(prefs);
  }, [prefs]);

  // Lock body scroll & focus reader when open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    rootRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Load bookmarks for current document
  useEffect(() => {
    if (!isOpen || !markdownUrl) return;
    setBookmarks(readMarkdownBookmarks(docKey));
  }, [isOpen, markdownUrl, docKey]);

  // Fetch Markdown document with AbortController cancellation
  useEffect(() => {
    if (!isOpen || !markdownUrl) {
      setContent("");
      setError("");
      setLoading(false);
      setFromCache(false);
      return;
    }

    const controller = new AbortController();
    hasRestoredScrollRef.current = false;
    setLoading(true);
    setError("");
    setControlsVisible(false);
    setSettingsOpen(false);
    setSearchOpen(false);
    setSearchQuery("");

    fetchMarkdownDocument(markdownUrl, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setContent(res.content);
        setFromCache(res.fromCache);
        setLoading(false);
      })
      .catch((err: any) => {
        if (controller.signal.aborted || err?.name === "AbortError") return;
        setError(err?.message || "Failed to load Markdown document.");
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [isOpen, markdownUrl, reloadNonce]);

  // Restore saved reading position once content is rendered
  useEffect(() => {
    if (!isOpen || loading || error || !content || hasRestoredScrollRef.current) return;
    hasRestoredScrollRef.current = true;

    const saved = readMarkdownProgress(docKey);
    const viewport = viewportRef.current;
    if (!viewport) return;

    requestAnimationFrame(() => {
      if (saved?.headingId) {
        const target = proseRef.current?.querySelector(`#${CSS.escape(saved.headingId)}`);
        if (target instanceof HTMLElement) {
          target.scrollIntoView({ block: "start" });
          setProgressPercent(saved.percent || 0);
          setActiveHeadingId(saved.headingId);
          return;
        }
      }
      if (saved?.scrollTop && saved.scrollTop > 0) {
        viewport.scrollTop = saved.scrollTop;
        setProgressPercent(saved.percent || 0);
      } else {
        viewport.scrollTop = 0;
        setProgressPercent(0);
      }
    });
  }, [isOpen, loading, error, content, docKey]);

  // Measure page stage width & total pages in Page Turn mode
  useEffect(() => {
    if (!isOpen || prefs.readingMode !== "page" || loading || error || !content) return;
    const stage = pageStageRef.current;
    const cols = pageColumnsRef.current;
    if (!stage || !cols) return;

    const measure = () => {
      const w = stage.clientWidth;
      if (w > 0) {
        setPageStageWidth(w);
        requestAnimationFrame(() => {
          const pages = Math.max(1, Math.round(cols.scrollWidth / w));
          setTotalPages(pages);
          setCurrentPage((prev) => Math.min(prev, pages));
        });
      }
    };

    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(stage);
    return () => ro?.disconnect();
  }, [isOpen, prefs.readingMode, prefs.fontSize, prefs.lineHeight, prefs.pageWidth, prefs.fontFamily, loading, error, content]);

  const goToPage = useCallback(
    (nextPage: number) => {
      const clamped = Math.max(1, Math.min(totalPages, nextPage));
      if (clamped === currentPage) return;
      setTurnAnim(clamped > currentPage ? "next" : "prev");
      setCurrentPage(clamped);
      const pct = totalPages > 1 ? Math.round(((clamped - 1) / (totalPages - 1)) * 100) : 100;
      setProgressPercent(pct);
      saveMarkdownProgress(docKey, {
        percent: pct,
        headingId: activeHeadingId || undefined,
        scrollTop: 0,
        updatedAt: Date.now(),
      });
      setTimeout(() => setTurnAnim(null), 380);
    },
    [currentPage, totalPages, docKey, activeHeadingId]
  );

  // Keyboard navigation (Escape + ArrowLeft/ArrowRight in Page Turn mode)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (searchOpen) {
          setSearchOpen(false);
          setSearchQuery("");
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        onClose();
        return;
      }
      if (prefs.readingMode === "page" && !searchOpen) {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          goToPage(currentPage + 1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          goToPage(currentPage - 1);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, searchOpen, settingsOpen, onClose, prefs.readingMode, currentPage, goToPage]);

  // Focus search input when opened
  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 30);
    } else {
      clearSearchHighlights(proseRef.current);
      setTotalMatches(0);
      setActiveMatchIdx(0);
    }
  }, [searchOpen]);

  // Apply search highlights when query or activeMatchIdx changes
  useEffect(() => {
    if (!searchOpen || !proseRef.current) return;
    const { total, activeElement } = applySearchHighlights(
      proseRef.current,
      searchQuery,
      activeMatchIdx
    );
    setTotalMatches(total);
    if (total > 0 && activeMatchIdx === 0) {
      setActiveMatchIdx(1);
      return;
    }
    if (total === 0 && activeMatchIdx !== 0) {
      setActiveMatchIdx(0);
    }
    if (activeElement) {
      if (prefs.readingMode === "page" && pageColumnsRef.current && pageStageWidth > 0) {
        const colRect = pageColumnsRef.current.getBoundingClientRect();
        const elRect = activeElement.getBoundingClientRect();
        const offsetX = elRect.left - colRect.left;
        const targetPg = Math.max(1, Math.min(totalPages, Math.floor(offsetX / pageStageWidth) + 1));
        goToPage(targetPg);
      } else {
        activeElement.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, [searchOpen, searchQuery, activeMatchIdx, content, prefs.readingMode, pageStageWidth, totalPages, goToPage]);

  const navigateToHeading = useCallback(
    (headingId: string) => {
      const container = proseRef.current;
      if (!container) return;
      const el = container.querySelector(`#${CSS.escape(headingId)}`);
      if (el instanceof HTMLElement) {
        if (prefs.readingMode === "page" && pageColumnsRef.current && pageStageWidth > 0) {
          const colRect = pageColumnsRef.current.getBoundingClientRect();
          const elRect = el.getBoundingClientRect();
          const offsetX = elRect.left - colRect.left;
          const targetPg = Math.max(1, Math.min(totalPages, Math.floor(offsetX / pageStageWidth) + 1));
          goToPage(targetPg);
        } else {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        setActiveHeadingId(headingId);
        if (typeof window !== "undefined" && window.innerWidth <= 860) {
          setTocOpen(false);
        }
      }
    },
    [prefs.readingMode, pageStageWidth, totalPages, goToPage]
  );

  // Track scroll progress & active heading
  const handleScroll = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const maxScroll = viewport.scrollHeight - viewport.clientHeight;
    const pct = maxScroll > 0 ? Math.min(100, Math.round((viewport.scrollTop / maxScroll) * 100)) : 100;
    setProgressPercent(pct);

    let currentHeadingId = "";
    if (proseRef.current) {
      const headingEls = proseRef.current.querySelectorAll("h1, h2, h3, h4, h5, h6");
      const viewportTop = viewport.getBoundingClientRect().top + 80;
      headingEls.forEach((h) => {
        const rect = h.getBoundingClientRect();
        if (rect.top <= viewportTop && h.id) {
          currentHeadingId = h.id;
        }
      });
    }
    if (currentHeadingId) {
      setActiveHeadingId(currentHeadingId);
    }

    saveMarkdownProgress(docKey, {
      percent: pct,
      headingId: currentHeadingId || undefined,
      scrollTop: Math.round(viewport.scrollTop),
      updatedAt: Date.now(),
    });
  }, [docKey]);

  const handleAddBookmark = () => {
    const activeHeading = headings.find((h) => h.id === activeHeadingId);
    const label = activeHeading?.text || `${progressPercent}% through document`;
    const newItem: MarkdownBookmark = {
      id: `bm_${Date.now()}`,
      headingId: activeHeadingId || undefined,
      title: label,
      percent: progressPercent,
      createdAt: Date.now(),
    };
    const updated = [newItem, ...bookmarks];
    setBookmarks(updated);
    saveMarkdownBookmarks(docKey, updated);
    setTocOpen(true);
    setTocTab("bookmarks");
  };

  const handleDeleteBookmark = (id: string) => {
    const updated = bookmarks.filter((b) => b.id !== id);
    setBookmarks(updated);
    saveMarkdownBookmarks(docKey, updated);
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      rootRef.current?.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleNextMatch = () => {
    if (totalMatches === 0) return;
    setActiveMatchIdx((prev) => (prev >= totalMatches ? 1 : prev + 1));
  };

  const handlePrevMatch = () => {
    if (totalMatches === 0) return;
    setActiveMatchIdx((prev) => (prev <= 1 ? totalMatches : prev - 1));
  };

  const handlePageTap = useCallback((e: React.MouseEvent<HTMLElement>) => {
    const selection = window.getSelection?.()?.toString();
    if (selection && selection.trim().length > 0) return;

    const target = e.target as HTMLElement | null;
    if (target?.closest("a, button, input, summary, details, [role='button']")) return;

    if (settingsOpen) {
      setSettingsOpen(false);
      return;
    }
    setControlsVisible((v) => !v);
  }, [settingsOpen]);

  if (!isOpen) return null;

  return (
    <div
      ref={rootRef}
      className="md-reader-root"
      data-md-theme={prefs.theme}
      data-md-highlight={prefs.highlightColor}
      role="dialog"
      aria-modal="true"
      aria-label={`Markdown Book Reader: ${title}`}
      tabIndex={-1}
    >
      {/* Header Toolbar (Hidden by default, tap page to toggle) */}
      <header className={`md-header ${controlsVisible ? "visible" : ""}`}>
        <div className="md-header-left">
          <button
            type="button"
            className="md-icon-btn"
            onClick={onClose}
            title="Close Reader (Esc)"
            aria-label="Close Reader"
          >
            <X size={20} />
          </button>
          <button
            type="button"
            className={`md-icon-btn ${tocOpen ? "active" : ""}`}
            onClick={() => setTocOpen((v) => !v)}
            title="Table of Contents & Bookmarks"
            aria-label="Toggle Table of Contents"
          >
            <List size={19} />
          </button>
          <div className="md-header-title-wrap">
            <div className="md-header-title" title={title}>
              {title}
            </div>
            <div className="md-header-subtitle">
              {lesson?.playlist ? `${lesson.playlist} · ` : ""}
              {fromCache ? "Offline Cached Copy" : "Markdown Notes"}
            </div>
          </div>
        </div>

        <div className="md-header-right">
          <button
            type="button"
            className={`md-icon-btn ${searchOpen ? "active" : ""}`}
            onClick={() => setSearchOpen((v) => !v)}
            title="Search in Document"
            aria-label="Search in Document"
          >
            <Search size={18} />
          </button>

          <button
            type="button"
            className="md-icon-btn"
            onClick={handleAddBookmark}
            disabled={!content || loading}
            title="Bookmark Current Section"
            aria-label="Bookmark Current Section"
          >
            <Bookmark size={18} />
          </button>

          <button
            type="button"
            className={`md-icon-btn ${settingsOpen ? "active" : ""}`}
            onClick={() => setSettingsOpen((v) => !v)}
            title="Reader Appearance & Typography"
            aria-label="Reader Settings"
          >
            <Type size={18} />
          </button>

          <button
            type="button"
            className="md-icon-btn"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Reading Mode"}
            aria-label="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
        </div>
      </header>

      {/* Appearance Settings Popover */}
      {settingsOpen && (
        <div className="md-settings-popover" role="region" aria-label="Reader Settings">
          <div className="md-setting-group">
            <div className="md-setting-label-row">
              <span>Theme</span>
            </div>
            <div className="md-pill-row">
              {(["light", "sepia", "dark"] as MarkdownTheme[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`md-pill-btn ${prefs.theme === t ? "active" : ""}`}
                  onClick={() => setPrefs((p) => ({ ...p, theme: t }))}
                >
                  {t[0].toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="md-setting-group">
            <div className="md-setting-label-row">
              <span>Font Size</span>
              <span>{prefs.fontSize}px</span>
            </div>
            <div className="md-pill-row">
              <button
                type="button"
                className="md-pill-btn"
                onClick={() =>
                  setPrefs((p) => ({ ...p, fontSize: Math.max(14, p.fontSize - 1) }))
                }
              >
                A-
              </button>
              <button
                type="button"
                className="md-pill-btn"
                onClick={() =>
                  setPrefs((p) => ({ ...p, fontSize: Math.min(26, p.fontSize + 1) }))
                }
              >
                A+
              </button>
            </div>
          </div>

          <div className="md-setting-group">
            <div className="md-setting-label-row">
              <span>Line Height</span>
            </div>
            <div className="md-pill-row">
              {(["compact", "normal", "relaxed"] as MarkdownLineHeight[]).map((lh) => (
                <button
                  key={lh}
                  type="button"
                  className={`md-pill-btn ${prefs.lineHeight === lh ? "active" : ""}`}
                  onClick={() => setPrefs((p) => ({ ...p, lineHeight: lh }))}
                >
                  {lh[0].toUpperCase() + lh.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="md-setting-group">
            <div className="md-setting-label-row">
              <span>Reading Mode</span>
            </div>
            <div className="md-pill-row">
              {(
                [
                  { id: "scroll", label: "Scroll" },
                  { id: "page", label: "Turn Page" },
                ] as Array<{ id: MarkdownReadingMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`md-pill-btn ${prefs.readingMode === m.id ? "active" : ""}`}
                  onClick={() => setPrefs((p) => ({ ...p, readingMode: m.id }))}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="md-setting-group">
            <div className="md-setting-label-row">
              <span>Reading Width</span>
            </div>
            <div className="md-pill-row">
              {(["narrow", "normal", "wide"] as MarkdownWidth[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  className={`md-pill-btn ${prefs.pageWidth === w ? "active" : ""}`}
                  onClick={() => setPrefs((p) => ({ ...p, pageWidth: w }))}
                >
                  {w[0].toUpperCase() + w.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="md-setting-group">
            <div className="md-setting-label-row">
              <span>Script / Font</span>
            </div>
            <div className="md-pill-row">
              {(
                [
                  { id: "auto", label: "Auto" },
                  { id: "serif", label: "Serif" },
                  { id: "sans", label: "Sans" },
                  { id: "kannada", label: "Kannada" },
                  { id: "telugu", label: "Telugu" },
                  { id: "sanskrit", label: "Sanskrit" },
                ] as Array<{ id: MarkdownFontOption; label: string }>
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`md-pill-btn ${prefs.fontFamily === f.id ? "active" : ""}`}
                  onClick={() => setPrefs((p) => ({ ...p, fontFamily: f.id }))}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="md-setting-group">
            <div className="md-setting-label-row">
              <span>Highlight Text Color (==text==)</span>
            </div>
            <div className="md-color-dots">
              {HIGHLIGHT_SWATCHES.map((swatch) => (
                <button
                  key={swatch.id}
                  type="button"
                  className={`md-color-dot ${prefs.highlightColor === swatch.id ? "active" : ""}`}
                  style={{ backgroundColor: swatch.hex }}
                  title={swatch.label}
                  aria-label={`Highlight color ${swatch.label}`}
                  onClick={() => setPrefs((p) => ({ ...p, highlightColor: swatch.id }))}
                />
              ))}
            </div>
          </div>

          <button
            type="button"
            className="md-reset-btn"
            onClick={() => setPrefs({ ...DEFAULT_MD_PREFS })}
          >
            <RotateCcw size={14} />
            <span>Reset Preferences</span>
          </button>
        </div>
      )}

      {/* Search Bar */}
      {searchOpen && (
        <div className="md-search-bar" role="search" aria-label="Search in Markdown document">
          <Search size={15} />
          <input
            ref={searchInputRef}
            type="text"
            className="md-search-input"
            placeholder="Search English, Kannada, Telugu, Sanskrit..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setActiveMatchIdx(1);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (e.shiftKey) handlePrevMatch();
                else handleNextMatch();
              } else if (e.key === "Escape") {
                setSearchOpen(false);
                setSearchQuery("");
              }
            }}
          />
          {searchQuery && (
            <span className="md-search-count">
              {totalMatches > 0 ? `${activeMatchIdx}/${totalMatches}` : "0"}
            </span>
          )}
          <button
            type="button"
            className="md-icon-btn"
            onClick={handlePrevMatch}
            disabled={totalMatches === 0}
            title="Previous match"
            aria-label="Previous match"
          >
            <ChevronUp size={16} />
          </button>
          <button
            type="button"
            className="md-icon-btn"
            onClick={handleNextMatch}
            disabled={totalMatches === 0}
            title="Next match"
            aria-label="Next match"
          >
            <ChevronDown size={16} />
          </button>
          <button
            type="button"
            className="md-icon-btn"
            onClick={() => {
              setSearchOpen(false);
              setSearchQuery("");
            }}
            title="Close search"
            aria-label="Close search"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Main Workspace */}
      <div className="md-workspace">
        {tocOpen && (
          <>
            <div className="md-toc-backdrop" onClick={() => setTocOpen(false)} />
            <aside className="md-toc-sidebar" aria-label="Table of Contents and Bookmarks">
              <div className="md-toc-header">
                <strong style={{ fontSize: "0.9rem" }}>Navigation</strong>
                <button
                  type="button"
                  className="md-icon-btn"
                  onClick={() => setTocOpen(false)}
                  aria-label="Close navigation"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="md-toc-tabs">
                <button
                  type="button"
                  className={`md-toc-tab ${tocTab === "toc" ? "active" : ""}`}
                  onClick={() => setTocTab("toc")}
                >
                  <List size={13} />
                  <span>Contents ({headings.length})</span>
                </button>
                <button
                  type="button"
                  className={`md-toc-tab ${tocTab === "bookmarks" ? "active" : ""}`}
                  onClick={() => setTocTab("bookmarks")}
                >
                  <Bookmark size={13} />
                  <span>Bookmarks ({bookmarks.length})</span>
                </button>
              </div>

              <div className="md-toc-list">
                {tocTab === "toc" ? (
                  headings.length > 0 ? (
                    headings.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        className={`md-toc-item level-${h.level} ${
                          activeHeadingId === h.id ? "active" : ""
                        }`}
                        onClick={() => navigateToHeading(h.id)}
                      >
                        {h.text}
                      </button>
                    ))
                  ) : (
                    <div style={{ padding: "1rem", fontSize: "0.82rem", color: "var(--md-text-muted)" }}>
                      No headings found in this document.
                    </div>
                  )
                ) : bookmarks.length > 0 ? (
                  bookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="md-bookmark-row"
                      onClick={() => {
                        if (bm.headingId) {
                          navigateToHeading(bm.headingId);
                        } else if (viewportRef.current) {
                          const maxScroll =
                            viewportRef.current.scrollHeight - viewportRef.current.clientHeight;
                          viewportRef.current.scrollTop = Math.round((bm.percent / 100) * maxScroll);
                        }
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div className="md-bookmark-title">{bm.title}</div>
                        <div className="md-bookmark-meta">{bm.percent}%</div>
                      </div>
                      <button
                        type="button"
                        className="md-icon-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteBookmark(bm.id);
                        }}
                        title="Delete bookmark"
                        aria-label="Delete bookmark"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                ) : (
                  <div style={{ padding: "1rem", fontSize: "0.82rem", color: "var(--md-text-muted)" }}>
                    No bookmarks yet. Click the bookmark icon in the toolbar to save a section.
                  </div>
                )}
              </div>
            </aside>
          </>
        )}

        {/* Loading State */}
        {loading && (
          <div className="md-state-overlay">
            <div className="md-spinner" />
            <h3 style={{ margin: 0, fontSize: "1.05rem" }}>Loading Markdown Book...</h3>
            <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--md-text-muted)" }}>
              Preparing multilingual reader
            </p>
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="md-state-overlay">
            <AlertCircle size={38} color="#ef4444" />
            <h3 style={{ margin: 0, fontSize: "1.1rem" }}>Unable to Open Markdown Notes</h3>
            <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--md-text-secondary)", maxWidth: 420 }}>
              {error}
            </p>
            <div style={{ display: "flex", gap: "0.6rem", marginTop: "0.5rem", flexWrap: "wrap", justifyContent: "center" }}>
              <button
                type="button"
                className="md-primary-btn"
                onClick={() => setReloadNonce((n) => n + 1)}
              >
                <RefreshCw size={15} />
                <span>Retry Loading</span>
              </button>
              <button
                type="button"
                className="md-reset-btn"
                onClick={onClose}
              >
                <X size={15} />
                <span>Close</span>
              </button>
              {isSafeLinkUrl(markdownUrl) && (
                <a
                  href={markdownUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="md-reset-btn"
                  style={{ textDecoration: "none" }}
                >
                  Open Original File
                </a>
              )}
            </div>
          </div>
        )}

        {/* Book Reading Viewport */}
        {!loading && !error && content && prefs.readingMode === "scroll" && (
          <main
            ref={viewportRef}
            className="md-scroll-viewport"
            onScroll={handleScroll}
            onClick={handlePageTap}
          >
            <article className={`md-book-paper width-${prefs.pageWidth}`}>
              <div
                ref={proseRef}
                className={`md-prose font-${prefs.fontFamily}`}
                style={
                  {
                    "--md-font-size": `${prefs.fontSize}px`,
                    "--md-line-height": LINE_HEIGHT_MAP[prefs.lineHeight],
                  } as React.CSSProperties
                }
              >
                <MarkdownProseView
                  content={content}
                  markdownUrl={markdownUrl}
                  allLessons={allLessons}
                  onNavigateHeading={navigateToHeading}
                  onOpenLesson={onOpenLesson}
                />
              </div>
            </article>
          </main>
        )}

        {/* Book Reading Viewport (Page Turn Mode) */}
        {!loading && !error && content && prefs.readingMode === "page" && (
          <main
            className="md-page-viewport"
            onPointerDown={(e) => {
              pointerStartRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };
            }}
            onPointerUp={(e) => {
              const start = pointerStartRef.current;
              pointerStartRef.current = null;
              if (!start) return;

              const selection = window.getSelection?.()?.toString();
              if (selection && selection.trim().length > 0) return;

              const target = e.target as HTMLElement | null;
              if (target?.closest("a, button, input, summary, details, [role='button']")) return;

              const dx = e.clientX - start.x;
              const dy = e.clientY - start.y;
              if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
                if (dx < 0) goToPage(currentPage + 1);
                else goToPage(currentPage - 1);
                return;
              }

              // Tap zones: left 22% = prev, right 22% = next, center = toggle bars
              const rect = e.currentTarget.getBoundingClientRect();
              const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
              if (relX < 0.22) {
                goToPage(currentPage - 1);
              } else if (relX > 0.78) {
                goToPage(currentPage + 1);
              } else {
                if (settingsOpen) setSettingsOpen(false);
                else setControlsVisible((v) => !v);
              }
            }}
          >
            <div className={`md-page-curl-shadow left ${turnAnim === "prev" ? "active" : ""}`} />
            <div className={`md-page-curl-shadow right ${turnAnim === "next" ? "active" : ""}`} />
            <div
              ref={pageStageRef}
              className={`md-page-stage ${
                turnAnim === "next" ? "turning-next" : turnAnim === "prev" ? "turning-prev" : ""
              }`}
            >
              <div
                ref={pageColumnsRef}
                className={`md-page-columns width-${prefs.pageWidth}`}
                style={{
                  columnWidth: `${pageStageWidth}px`,
                  transform: `translateX(-${(currentPage - 1) * pageStageWidth}px)`,
                }}
              >
                <div
                  ref={proseRef}
                  className={`md-prose font-${prefs.fontFamily}`}
                  style={
                    {
                      "--md-font-size": `${prefs.fontSize}px`,
                      "--md-line-height": LINE_HEIGHT_MAP[prefs.lineHeight],
                    } as React.CSSProperties
                  }
                >
                  <MarkdownProseView
                    content={content}
                    markdownUrl={markdownUrl}
                    allLessons={allLessons}
                    onNavigateHeading={navigateToHeading}
                    onOpenLesson={onOpenLesson}
                  />
                </div>
              </div>
            </div>
          </main>
        )}
      </div>

      {/* Footer Reading Progress (Hidden by default, tap page to toggle) */}
      <footer className={`md-footer ${controlsVisible ? "visible" : ""}`}>
        {prefs.readingMode === "page" ? (
          <>
            <button
              type="button"
              className="md-icon-btn"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage <= 1}
              title="Previous Page"
              aria-label="Previous Page"
            >
              <ChevronLeft size={18} />
            </button>
            <input
              type="range"
              className="md-page-scrubber"
              min={1}
              max={totalPages}
              value={currentPage}
              onChange={(e) => goToPage(parseInt(e.target.value, 10))}
              aria-label="Page Scrubber"
            />
            <button
              type="button"
              className="md-icon-btn"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage >= totalPages}
              title="Next Page"
              aria-label="Next Page"
            >
              <ChevronRight size={18} />
            </button>
            <span>
              Page {currentPage} / {totalPages}
            </span>
          </>
        ) : (
          <>
            <span>{progressPercent}% read</span>
            <div className="md-progress-track" aria-hidden="true">
              <div className="md-progress-fill" style={{ width: `${progressPercent}%` }} />
            </div>
            <span>{headings.length > 0 ? `${headings.length} sections` : "Continuous"}</span>
          </>
        )}
      </footer>
    </div>
  );
}
