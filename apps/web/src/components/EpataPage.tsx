import { useState, useEffect, useRef, useMemo, lazy, Suspense } from "react";
import { BookOpen, FolderOpen, Share2, Download, Copy, Check, ExternalLink, FileText } from "lucide-react";
import { DocxReaderModal } from "./DocxReaderModal";
import { downloadResourceSafely } from "./reader/markdownReaderUtils";

const MarkdownReaderModal = lazy(() =>
  import("./reader/MarkdownReaderModal").then((m) => ({ default: m.MarkdownReaderModal }))
);
import {
  loadLessons,
  getLessonResources,
  getCoursePdfUrl,
  isJsonResourceUrl,
  readWatchProgress,
  readBookmarks,
  toggleLessonBookmark,
  updateSingleLessonProgress,
  readLastPlaylist,
  saveLastPlaylist,
  readLastLessonId,
  saveLastLessonId,
  saveWatchProgress,
  saveBookmarks,
  type Lesson,
  type WatchProgressMap,
  type BookmarksMap,
} from "../lib/epata";
import "../styles/epata.css";

interface EpataPageProps {
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSidebar?: () => void;
}

type FilterTab = "all" | "favorites" | "pdf" | "unwatched" | "completed";

// Declare YT for window
declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady: () => void;
  }
}

export default function EpataPage({
  theme = "light",
  onToggleTheme,
  onOpenSidebar,
}: EpataPageProps) {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedPlaylist, setSelectedPlaylist] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  // User learning state
  const [progress, setProgress] = useState<WatchProgressMap>(readWatchProgress);
  const [bookmarks, setBookmarks] = useState<BookmarksMap>(readBookmarks);
  const [lastLessonId, setLastLessonId] = useState<string>(readLastLessonId);

  // Active Video Modal State
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);

  // Active DOCX Book Reader Modal State
  const [activeDocxLesson, setActiveDocxLesson] = useState<Lesson | null>(null);

  // Active Markdown Book Reader Modal State
  const [activeMarkdownLesson, setActiveMarkdownLesson] = useState<Lesson | null>(null);
  const [copiedPromptKey, setCopiedPromptKey] = useState<string | null>(null);

  const handleCopyStudyPrompt = async (key: string, promptText: string) => {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedPromptKey(key);
      window.setTimeout(() => setCopiedPromptKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {}
  };

  // Active Download & Copy Resources Modal State
  const [downloadModalLesson, setDownloadModalLesson] = useState<Lesson | null>(null);
  const [copiedResourceKey, setCopiedResourceKey] = useState<string | null>(null);
  const [pdfLoadingKey, setPdfLoadingKey] = useState<string | null>(null);

  const handleOpenMarkdownPdf = async (key: string, url: string, title: string) => {
    if (pdfLoadingKey) return;
    setPdfLoadingKey(key);
    try {
      const { openMarkdownPdfPreview } = await import("./reader/markdownPdfExport");
      await openMarkdownPdfPreview(url, title);
    } catch (err: any) {
      const msg = err?.message || "Could not prepare PDF preview.";
      setToastMessage(msg);
      setTimeout(() => {
        setToastMessage((prev) => (prev === msg ? null : prev));
      }, 3000);
    } finally {
      setPdfLoadingKey((prev) => (prev === key ? null : prev));
    }
  };

  // Toast notification for user actions (e.g. copied share link)
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const playerRef = useRef<any>(null);
  const progressTimerRef = useRef<any>(null);

  // Load Lessons & Initialize
  useEffect(() => {
    let isMounted = true;
    const fetchCatalog = async () => {
      try {
        const list = await loadLessons();
        if (!isMounted) return;
        setLessons(list);

        // Derive unique playlists
        const uniquePlaylists = Array.from(new Set(list.map((l) => l.playlist))).filter(Boolean);
        const savedPl = readLastPlaylist();
        let initialPl =
          savedPl && uniquePlaylists.includes(savedPl)
            ? savedPl
            : "";

        // Check URL parameters for direct deep-linking (?page=epata&course=...&lesson=...)
        const params = new URLSearchParams(window.location.search);
        const urlCourse = params.get("course");
        const urlLessonId = params.get("lesson") || params.get("v");

        if (urlCourse && uniquePlaylists.includes(urlCourse)) {
          initialPl = urlCourse;
        }

        if (urlLessonId) {
          const matched = list.find((l) => l.id === urlLessonId || l.videoId === urlLessonId);
          if (matched) {
            if (matched.playlist) initialPl = matched.playlist;
            setActiveLesson(matched);
          }
        }

        setSelectedPlaylist(initialPl);
      } catch (err) {
        console.error("Failed to load lessons:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    void fetchCatalog();

    // Load YouTube IFrame API if not already present
    if (!window.YT) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScriptTag = document.getElementsByTagName("script")[0];
      firstScriptTag?.parentNode?.insertBefore(tag, firstScriptTag);
    }

    return () => {
      isMounted = false;
    };
  }, []);

  // Save selected playlist
  const handleSelectPlaylist = (pl: string) => {
    setSelectedPlaylist(pl);
    saveLastPlaylist(pl);
  };

  // Playlists List
  const playlists = useMemo(() => {
    return Array.from(new Set(lessons.map((l) => l.playlist))).filter(Boolean);
  }, [lessons]);

  // Lessons belonging to the selected playlist (or all if favorites cross-course)
  const currentCourseLessons = useMemo(() => {
    return lessons.filter((l) => l.status === "ON" && l.playlist === selectedPlaylist);
  }, [lessons, selectedPlaylist]);

  // Filtered & Sorted Lessons
  const displayLessons = useMemo(() => {
    const list =
      activeTab === "favorites"
        ? lessons.filter((l) => l.status === "ON" && (l.videoId ? bookmarks[l.videoId] : false))
        : currentCourseLessons;

    const filtered = list.filter((l) => {
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = l.title.toLowerCase().includes(q);
        const matchId = l.id.toLowerCase().includes(q);
        if (!matchTitle && !matchId) return false;
      }

      // Tab filters (With Notes includes PDF, DOCX, Markdown, or resources)
      if (activeTab === "pdf") {
        const hasNotesRes = getLessonResources(l).some(
          (r) => r.type === "pdf" || r.type === "docx" || r.type === "markdown"
        );
        if (!l.pdfLink && !l.docxUrl && !l.markdownUrl && !hasNotesRes) return false;
      }
      if (activeTab === "completed" && (!l.videoId || !progress[l.videoId]?.watched)) return false;
      if (activeTab === "unwatched" && l.videoId && progress[l.videoId]?.watched) return false;

      return true;
    });

    return sortOrder === "desc" ? [...filtered].reverse() : filtered;
  }, [lessons, currentCourseLessons, activeTab, bookmarks, searchQuery, progress, sortOrder]);

  // Stats for the active course
  const totalLessonsInCourse = currentCourseLessons.length;
  const watchedLessonsInCourse = useMemo(() => {
    return currentCourseLessons.filter((l) => l.videoId && progress[l.videoId]?.watched).length;
  }, [currentCourseLessons, progress]);

  const courseCompletionPercent =
    totalLessonsInCourse > 0
      ? Math.round((watchedLessonsInCourse / totalLessonsInCourse) * 100)
      : 0;

  // Find resume lesson
  const resumeCandidate = useMemo(() => {
    if (lastLessonId) {
      const match = lessons.find((l) => l.id === lastLessonId || l.videoId === lastLessonId);
      if (match) return match;
    }
    // Otherwise first unwatched in course
    const firstUnwatched = currentCourseLessons.find((l) => l.videoId && !progress[l.videoId]?.watched);
    return firstUnwatched || currentCourseLessons[0] || null;
  }, [lastLessonId, lessons, currentCourseLessons, progress]);

  // Toggle Bookmark
  const handleToggleBookmark = (e: React.MouseEvent, videoId?: string) => {
    e.stopPropagation();
    if (!videoId) return;
    const updated = toggleLessonBookmark(videoId);
    setBookmarks(updated);
  };

  // Share YouTube Video Link Handler
  const handleShareLesson = async (e: React.MouseEvent, lesson: Lesson) => {
    e.stopPropagation();
    try {
      const youtubeUrl =
        lesson.videoUrl ||
        (lesson.videoId ? `https://www.youtube.com/watch?v=${lesson.videoId}` : "") ||
        window.location.href;
      const shareTitle = lesson.title || "Vedic Astrology Lesson";

      if (navigator.share) {
        try {
          await navigator.share({
            title: shareTitle,
            text: `${shareTitle}\n${youtubeUrl}`,
            url: youtubeUrl,
          });
          return;
        } catch (err: any) {
          if (err.name === "AbortError") return;
        }
      }

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(youtubeUrl);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = youtubeUrl;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
      }

      setToastMessage("YouTube video link copied to clipboard!");
      setTimeout(() => {
        setToastMessage((prev) => (prev === "YouTube video link copied to clipboard!" ? null : prev));
      }, 2500);
    } catch (err) {
      console.error("Failed to share YouTube link:", err);
    }
  };

  // Copy Resource URL Handler for Download Popup
  const handleCopyResourceUrl = async (key: string, url: string, label: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = url;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
      }
      setCopiedResourceKey(key);
      setToastMessage(`${label} URL copied to clipboard!`);
      setTimeout(() => {
        setCopiedResourceKey((prev) => (prev === key ? null : prev));
      }, 2000);
      setTimeout(() => {
        setToastMessage((prev) => (prev === `${label} URL copied to clipboard!` ? null : prev));
      }, 2500);
    } catch (err) {
      console.error("Failed to copy resource URL:", err);
    }
  };

  // Open Video Player Modal
  const handleOpenVideo = (lesson: Lesson) => {
    setActiveLesson(lesson);
    if (lesson.videoId) {
      saveLastLessonId(lesson.id || lesson.videoId);
      setLastLessonId(lesson.id || lesson.videoId);
    }
  };

  // Close Video Player Modal
  const handleCloseVideo = () => {
    if (playerRef.current?.getCurrentTime && activeLesson?.videoId) {
      const currentTime = playerRef.current.getCurrentTime();
      const duration = playerRef.current.getDuration();
      const updated = updateSingleLessonProgress(activeLesson.videoId, currentTime, duration);
      setProgress(updated);
    }
    if (progressTimerRef.current) {
      clearInterval(progressTimerRef.current);
    }
    if (playerRef.current) {
      try {
        playerRef.current.destroy();
      } catch { }
      playerRef.current = null;
    }
    setActiveLesson(null);
  };

  // Toggle manual watched status
  const handleToggleWatchedManual = (videoId?: string) => {
    if (!videoId) return;
    const isCurrentlyWatched = !!progress[videoId]?.watched;
    const updated = updateSingleLessonProgress(
      videoId,
      progress[videoId]?.lastPosition || 0,
      progress[videoId]?.duration || 100,
      !isCurrentlyWatched
    );
    setProgress(updated);
  };

  // Next / Previous Navigation in Player Modal
  const currentIndex = useMemo(() => {
    if (!activeLesson) return -1;
    return displayLessons.findIndex((l) => l.id === activeLesson.id);
  }, [activeLesson, displayLessons]);

  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex !== -1 && currentIndex < displayLessons.length - 1;

  const handlePlayPrev = () => {
    if (hasPrev) {
      handleOpenVideo(displayLessons[currentIndex - 1]);
    }
  };

  const handlePlayNext = () => {
    if (hasNext) {
      handleOpenVideo(displayLessons[currentIndex + 1]);
    }
  };

  // Initialize YouTube IFrame Player when activeLesson opens
  useEffect(() => {
    if (!activeLesson?.videoId) return;

    const vid = activeLesson.videoId;
    const savedPos = progress[vid]?.lastPosition || 0;

    const initPlayer = () => {
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch { }
        playerRef.current = null;
      }

      const container = document.getElementById("epata-yt-iframe-slot");
      if (container) {
        container.innerHTML = '<div id="epata-yt-player-target"></div>';
      }

      if (!window.YT?.Player) return;

      playerRef.current = new window.YT.Player("epata-yt-player-target", {
        height: "100%",
        width: "100%",
        host: "https://www.youtube.com",
        videoId: vid,
        playerVars: {
          autoplay: 1,
          playsinline: 1,
          start: Math.floor(savedPos),
          rel: 0,
          modestbranding: 1,
          origin: window.location.origin,
          enablejsapi: 1,
        },
        events: {
          onReady: (event: any) => {
            try {
              event.target.playVideo();
            } catch { }
          },
          onStateChange: (event: any) => {
            const PLAYING = 1;
            const ENDED = 0;

            if (event.data === PLAYING) {
              if (progressTimerRef.current) clearInterval(progressTimerRef.current);
              progressTimerRef.current = setInterval(() => {
                if (playerRef.current?.getCurrentTime) {
                  const cur = playerRef.current.getCurrentTime();
                  const dur = playerRef.current.getDuration();
                  const updated = updateSingleLessonProgress(vid, cur, dur);
                  setProgress(updated);
                }
              }, 5000);
            } else {
              if (progressTimerRef.current) clearInterval(progressTimerRef.current);
              if (playerRef.current?.getCurrentTime) {
                const cur = playerRef.current.getCurrentTime();
                const dur = playerRef.current.getDuration();
                const isFinished = event.data === ENDED;
                const updated = updateSingleLessonProgress(
                  vid,
                  cur,
                  dur,
                  isFinished ? true : undefined
                );
                setProgress(updated);
              }
            }
          },
        },
      });
    };

    if (window.YT && window.YT.Player) {
      initPlayer();
    } else {
      window.onYouTubeIframeAPIReady = initPlayer;
    }

    return () => {
      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch { }
        playerRef.current = null;
      }
    };
  }, [activeLesson?.videoId]);

  return (
    <div className={`epata-page ${theme}`}>
      {/* Main Container */}
      <main className="epata-main-container">
        {/* Course Banner & Progress Overview */}
        <section className="epata-course-banner" aria-label="Course overview and progress">
          <div className="epata-banner-top">
            <div className="epata-banner-heading">
              <span className="epata-banner-icon" aria-hidden="true">
                🎓
              </span>
              <div>
                <h2 className="epata-banner-title">Vedic Classroom</h2>
                <p className="epata-banner-subtitle">
                  Comprehensive video lectures and study notes for students.
                </p>
              </div>
            </div>

            {/* Course Selector Dropdown */}
            <div className="epata-course-picker">
              <label htmlFor="epata-course-select" style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                Course:
              </label>
              <select
                id="epata-course-select"
                className="epata-course-select"
                value={selectedPlaylist}
                onChange={(e) => handleSelectPlaylist(e.target.value)}
                aria-label="Select Course Playlist"
              >
                <option value="">-- Choose Course --</option>
                {playlists.map((pl) => (
                  <option key={pl} value={pl}>
                    {pl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Progress Bar & Resume Button */}
          {selectedPlaylist && activeTab !== "favorites" && (
            <div className="epata-progress-panel">
              <div className="epata-progress-meta">
                <span>
                  <strong>Course Progress:</strong> {watchedLessonsInCourse} of{" "}
                  {totalLessonsInCourse} Lessons Completed
                </span>
                <span className="epata-progress-percent">{courseCompletionPercent}%</span>
              </div>

              <div
                className="epata-course-progressbar"
                role="progressbar"
                aria-valuenow={courseCompletionPercent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="epata-course-progressbar-fill"
                  style={{ width: `${courseCompletionPercent}%` }}
                />
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", marginTop: "8px" }}>
                {resumeCandidate && (
                  <button
                    type="button"
                    className="epata-resume-btn"
                    style={{ marginTop: 0 }}
                    onClick={() => handleOpenVideo(resumeCandidate)}
                    title={`Continue: ${resumeCandidate.title}`}
                  >
                    ▶ Resume Learning ({resumeCandidate.title.slice(0, 32)}...)
                  </button>
                )}
                {getCoursePdfUrl(selectedPlaylist) && (
                  <a
                    href={getCoursePdfUrl(selectedPlaylist)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="epata-resume-btn"
                    style={{ marginTop: 0, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}
                    title="Download compiled full course study notes PDF"
                  >
                    <Download size={15} /> Full Course PDF
                  </a>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Toolbar: Search, Filters, and Tools */}
        <section className="epata-toolbar" aria-label="Lessons search and filters">
          <div className="epata-search-box">
            <span className="epata-search-icon" aria-hidden="true">
              🔍
            </span>
            <input
              type="text"
              className="epata-search-input"
              placeholder="Search lessons by title, topic, or code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search lessons"
            />
            {searchQuery && (
              <button
                type="button"
                className="epata-search-clear"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search query"
              >
                &times;
              </button>
            )}
          </div>

          {/* Filter Chips */}
          <div className="epata-filter-chips">
            <button
              type="button"
              className={`epata-chip ${activeTab === "all" ? "active" : ""}`}
              onClick={() => setActiveTab("all")}
              title="All Lessons"
              aria-label="All Lessons"
            >
              <span className="epata-btn-icon">📚</span>
              <span className="epata-btn-text">All Lessons</span>
            </button>
            <button
              type="button"
              className={`epata-chip ${activeTab === "favorites" ? "active" : ""}`}
              onClick={() => setActiveTab("favorites")}
              title="Bookmarks"
              aria-label="Bookmarks"
            >
              <span className="epata-btn-icon">⭐</span>
              <span className="epata-btn-text">Bookmarks</span>
            </button>
            <button
              type="button"
              className={`epata-chip ${activeTab === "pdf" ? "active" : ""}`}
              onClick={() => setActiveTab("pdf")}
              title="With Notes"
              aria-label="With Notes"
            >
              <span className="epata-btn-icon">📄</span>
              <span className="epata-btn-text">With Notes</span>
            </button>
            <button
              type="button"
              className={`epata-chip ${activeTab === "unwatched" ? "active" : ""}`}
              onClick={() => setActiveTab("unwatched")}
              title="Unwatched"
              aria-label="Unwatched"
            >
              <span className="epata-btn-icon">⏳</span>
              <span className="epata-btn-text">Unwatched</span>
            </button>
            <button
              type="button"
              className={`epata-chip ${activeTab === "completed" ? "active" : ""}`}
              onClick={() => setActiveTab("completed")}
              title="Completed"
              aria-label="Completed"
            >
              <span className="epata-btn-icon">✅</span>
              <span className="epata-btn-text">Completed</span>
            </button>

            {/* Sort Order Toggle */}
            <button
              type="button"
              className="epata-chip epata-sort-chip"
              onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
              title={sortOrder === "asc" ? "Sort: Oldest to Newest" : "Sort: Newest to Oldest"}
              aria-label={sortOrder === "asc" ? "Sort Ascending" : "Sort Descending"}
            >
              <span className="epata-btn-icon">{sortOrder === "asc" ? "⬆️" : "⬇️"}</span>
              <span className="epata-btn-text">{sortOrder === "asc" ? "Asc" : "Desc"}</span>
            </button>
          </div>
        </section>

        {/* Count Bar */}
        <div className="epata-lessons-count-bar">
          {selectedPlaylist || activeTab === "favorites" ? (
            <span>
              Showing <strong>{displayLessons.length}</strong>{" "}
              {displayLessons.length === 1 ? "lesson" : "lessons"}
            </span>
          ) : (
            <span>Please select a course to view lessons</span>
          )}
          {activeTab === "favorites" && <span>Filtered by Bookmarked Lessons across courses</span>}
        </div>

        {/* Lessons Cards Grid */}
        {loading ? (
          <div className="epata-empty-state">
            <div className="epata-empty-icon">⏳</div>
            <h3 className="epata-empty-title">Loading Vedic Lessons...</h3>
            <p className="epata-empty-desc">Please wait while the course catalog is being prepared.</p>
          </div>
        ) : !selectedPlaylist && activeTab !== "favorites" ? (
          <div className="epata-empty-state">
            <div className="epata-empty-icon">🎓</div>
            <h3 className="epata-empty-title">Choose Course</h3>
            <p className="epata-empty-desc">
              Please choose a course playlist from the dropdown above to view lessons.
            </p>
          </div>
        ) : displayLessons.length === 0 ? (
          <div className="epata-empty-state">
            <div className="epata-empty-icon">📖</div>
            <h3 className="epata-empty-title">No Lessons Found</h3>
            <p className="epata-empty-desc">
              {searchQuery
                ? `No lessons matched "${searchQuery}". Try a different keyword.`
                : activeTab === "favorites"
                  ? "You haven't bookmarked any lessons yet. Click the star icon on any card to save it here!"
                  : "No lessons available under this filter."}
            </p>
          </div>
        ) : (
          <section className="epata-lessons-grid" aria-label="Course lessons list">
            {displayLessons.map((lesson) => {
              const vid = lesson.videoId || "";
              const isWatched = vid ? !!progress[vid]?.watched : false;
              const isBookmarked = vid ? !!bookmarks[vid] : false;
              const duration = vid ? progress[vid]?.duration || 0 : 0;
              const lastPos = vid ? progress[vid]?.lastPosition || 0 : 0;
              const watchPercent =
                duration > 0 ? Math.min(100, Math.round((lastPos / duration) * 100)) : 0;
              const hasWatchedSome = lastPos > 0 || isWatched;

              return (
                <article key={lesson.id} className="epata-card">
                  {/* Thumbnail & Overlays */}
                  <div
                    className="epata-card-thumb-wrap"
                    onClick={() => handleOpenVideo(lesson)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Play lesson: ${lesson.title}`}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleOpenVideo(lesson);
                      }
                    }}
                  >
                    <img
                      src={lesson.thumbnail || `https://img.youtube.com/vi/${vid}/mqdefault.jpg`}
                      alt={lesson.title}
                      className="epata-card-thumb"
                      loading="lazy"
                    />

                    {/* Bookmark Star Button */}
                    <button
                      type="button"
                      className={`epata-card-star-btn ${isBookmarked ? "active" : ""}`}
                      onClick={(e) => handleToggleBookmark(e, vid)}
                      title={isBookmarked ? "Remove Bookmark" : "Add to Bookmarks"}
                      aria-label="Bookmark lesson"
                    >
                      ★
                    </button>

                    {/* Watched Status Badge */}
                    {isWatched && (
                      <span className="epata-card-status-badge">
                        <span>✓</span> Completed
                      </span>
                    )}

                    {/* Play Overlay */}
                    <div className="epata-play-overlay">
                      <svg width="18" height="18" viewBox="0 0 24 24">
                        <polygon points="5 3 19 12 5 21 5 3" />
                      </svg>
                    </div>

                    {/* Mini Progress Fill */}
                    {watchPercent > 0 && !isWatched && (
                      <div className="epata-card-progress">
                        <div
                          className="epata-card-progress-fill"
                          style={{ width: `${watchPercent}%` }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Body Content */}
                  <div className="epata-card-body">
                    <h3 className="epata-card-title" title={lesson.title}>
                      {lesson.title}
                    </h3>

                    <div className="epata-card-footer">
                      <div className="epata-card-doc-actions">
                        {(() => {
                          const resourceList = getLessonResources(lesson);
                          const hasYt = Boolean(lesson.videoUrl || lesson.videoId);
                          const totalCount = resourceList.length + (hasYt ? 1 : 0);
                          if (totalCount === 0) return null;
                          return (
                            <button
                              type="button"
                              className="epata-resources-pill-btn"
                              onClick={() => setDownloadModalLesson(lesson)}
                              title="Open Study Materials, Notes & Links"
                              aria-label={`Resources (${totalCount})`}
                            >
                              <FolderOpen size={15} />
                              <span>Resources</span>
                              <span className="epata-resources-count">{totalCount}</span>
                            </button>
                          );
                        })()}
                      </div>

                      <button
                        type="button"
                        className={`epata-play-text-btn ${hasWatchedSome ? "is-continue" : ""}`}
                        onClick={() => handleOpenVideo(lesson)}
                      >
                        ▶ {hasWatchedSome ? "Continue" : "Watch"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      {/* Theater / Modal Video Player */}
      {activeLesson && (
        <div
          className="epata-player-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="epata-modal-title"
        >
          <div className="epata-player-container">
            {/* Modal Header */}
            <div className="epata-player-header">
              <div className="epata-player-title-box">
                <span className="epata-player-badge">{activeLesson.playlist}</span>
                <h2 id="epata-modal-title" className="epata-player-title" title={activeLesson.title}>
                  {activeLesson.title}
                </h2>
              </div>

              <button
                type="button"
                className="epata-player-close-btn"
                onClick={handleCloseVideo}
                title="Close Video"
                aria-label="Close Video"
              >
                &times;
              </button>
            </div>

            {/* Video IFrame Container */}
            <div className="epata-player-frame-wrap" id="epata-yt-iframe-slot">
              <div id="epata-yt-player-target">
                <iframe
                  title={activeLesson.title}
                  src={`https://www.youtube.com/embed/${activeLesson.videoId}?autoplay=1&enablejsapi=1&rel=0&origin=${encodeURIComponent(
                    typeof window !== "undefined" ? window.location.origin : ""
                  )}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>

            {/* Modal Controls Bar */}
            <div className="epata-player-controls">
              {/* Prev / Next Buttons */}
              <div className="epata-player-nav-group">
                <button
                  type="button"
                  className="epata-player-btn"
                  onClick={handlePlayPrev}
                  disabled={!hasPrev}
                  title="Previous Lesson"
                >
                  ⏮ Previous Class
                </button>

                <button
                  type="button"
                  className="epata-player-btn"
                  onClick={handlePlayNext}
                  disabled={!hasNext}
                  title="Next Lesson"
                >
                  Next Class ⏭
                </button>
              </div>

              {/* Study Notes, YouTube Link, and Watched Toggle */}
              <div className="epata-player-nav-group">
                {activeLesson.docxUrl && (
                  <button
                    type="button"
                    className="epata-player-btn"
                    onClick={() => setActiveDocxLesson(activeLesson)}
                    title="Read Study Notes in Book Reader"
                  >
                    📘 Read DOCX Notes
                  </button>
                )}

                {activeLesson.markdownUrl && (
                  <button
                    type="button"
                    className="epata-player-btn"
                    onClick={() => setActiveMarkdownLesson(activeLesson)}
                    title="Read Markdown Notes in Book Reader"
                  >
                    📝 Read Markdown Notes
                  </button>
                )}

                {activeLesson.pdfLink && (
                  <a
                    href={activeLesson.pdfLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="epata-player-btn"
                    title="Open or Download PDF Notes"
                  >
                    📄 Open PDF Notes
                  </a>
                )}

                {activeLesson.notebookUrl && (
                  <a
                    href={activeLesson.notebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="epata-player-btn"
                    title="Ask AI & Study in Google NotebookLM"
                  >
                    ✨ Open in NotebookLM ↗
                  </a>
                )}

                {activeLesson.url && (
                  <>
                    <a
                      href={activeLesson.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="epata-player-btn"
                      title="Open Web Tool / External Resource Link"
                    >
                      🌐 Web Resource ↗
                    </a>
                    {isJsonResourceUrl(activeLesson.url) && (
                      <button
                        type="button"
                        className="epata-player-btn"
                        title="Download JSON file"
                        onClick={() => void downloadResourceSafely(activeLesson.url!, `${activeLesson.id || "resource"}.json`)}
                      >
                        <Download size={15} /> Download JSON
                      </button>
                    )}
                  </>
                )}

                {activeLesson.videoUrl && (
                  <a
                    href={activeLesson.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="epata-player-btn"
                    title="Open on YouTube website"
                  >
                    📺 Open on YouTube
                  </a>
                )}

                <button
                  type="button"
                  className="epata-player-btn share-player-btn"
                  onClick={() => activeLesson && setDownloadModalLesson(activeLesson)}
                  title="Share & Download Links"
                >
                  <Share2 size={15} /> Share / Links
                </button>

                <button
                  type="button"
                  className={`epata-player-btn ${activeLesson.videoId && progress[activeLesson.videoId]?.watched
                      ? "active-watched"
                      : ""
                    }`}
                  onClick={() => handleToggleWatchedManual(activeLesson.videoId)}
                  title="Toggle completed status"
                >
                  {activeLesson.videoId && progress[activeLesson.videoId]?.watched
                    ? "✓ Marked as Completed"
                    : "Mark as Completed"}
                </button>
              </div>

              {activeLesson.notebookUrl && (
                <div className="epata-study-prompts-bar">
                  <span className="epata-study-prompts-label">✨ NotebookLM Study Prompts (click to copy):</span>
                  <div className="epata-study-prompts-chips">
                    {[
                      {
                        key: "summary",
                        label: "📝 Key Rules Summary",
                        prompt: `Summarize the key rules and concepts from "${activeLesson.title}" in 5 clear bullet points.`,
                      },
                      {
                        key: "examples",
                        label: "🔮 Horoscope Examples",
                        prompt: `Give 3 practical horoscope examples illustrating the principles taught in "${activeLesson.title}".`,
                      },
                      {
                        key: "quiz",
                        label: "🧠 5-Question Quiz",
                        prompt: `Create a 5-question multiple-choice quiz with answers and explanations based on "${activeLesson.title}".`,
                      },
                      {
                        key: "mistakes",
                        label: "⚠️ Common Mistakes",
                        prompt: `What are the common mistakes students make when applying the rules from "${activeLesson.title}"?`,
                      },
                    ].map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        className={`epata-study-prompt-chip ${copiedPromptKey === item.key ? "is-copied" : ""}`}
                        onClick={() => handleCopyStudyPrompt(item.key, item.prompt)}
                        title={item.prompt}
                      >
                        {copiedPromptKey === item.key ? "✓ Copied!" : item.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* In-App DOCX Book Reader Modal */}
      <DocxReaderModal
        isOpen={!!activeDocxLesson}
        docxUrl={activeDocxLesson?.docxUrl || ""}
        title={activeDocxLesson?.title || "Lesson Notes"}
        lesson={activeDocxLesson}
        onClose={() => setActiveDocxLesson(null)}
      />

      {/* In-App Markdown Book Reader Modal (Lazy-loaded) */}
      {activeMarkdownLesson && (
        <Suspense fallback={null}>
          <MarkdownReaderModal
            isOpen={!!activeMarkdownLesson}
            markdownUrl={activeMarkdownLesson.markdownUrl || ""}
            title={activeMarkdownLesson.title || "Lesson Notes"}
            lesson={activeMarkdownLesson}
            allLessons={lessons}
            onOpenLesson={(nextLesson) => setActiveMarkdownLesson(nextLesson)}
            onClose={() => setActiveMarkdownLesson(null)}
          />
        </Suspense>
      )}

      {/* Download & Copy Resources Modal Popup */}
      {downloadModalLesson && (
        <div
          className="epata-resource-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="epata-resource-modal-title"
          onClick={() => setDownloadModalLesson(null)}
        >
          <div
            className="epata-resource-modal-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="epata-resource-modal-header">
              <h3 id="epata-resource-modal-title" className="epata-resource-modal-title">
                {downloadModalLesson.title}
              </h3>
              <button
                type="button"
                className="epata-resource-modal-close"
                onClick={() => setDownloadModalLesson(null)}
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            <div className="epata-resource-modal-body">
              {(() => {
                const typeMeta: Record<string, { label: string; icon: string; downloadable: boolean }> = {
                  docx: { label: "Docx", icon: "📘", downloadable: true },
                  markdown: { label: "MarkDown", icon: "📝", downloadable: true },
                  pdf: { label: "PDF", icon: "📄", downloadable: true },
                  notebook: { label: "NotebookLM", icon: "✨", downloadable: false },
                  url: { label: "Web Resources", icon: "🌐", downloadable: false },
                };

                const lessonResources = getLessonResources(downloadModalLesson);
                const youtube =
                  downloadModalLesson.videoUrl ||
                  (downloadModalLesson.videoId
                    ? `https://www.youtube.com/watch?v=${downloadModalLesson.videoId}`
                    : "");

                const RESOURCE_ORDER: Record<string, number> = {
                  docx: 0,
                  markdown: 1,
                  pdf: 2,
                  notebook: 3,
                  url: 4,
                  youtube: 5,
                };

                const items = [
                  ...lessonResources.map((r, idx) => {
                    const meta = typeMeta[r.type] || typeMeta.url;
                    return {
                      key: `${r.type}_${idx}`,
                      type: r.type,
                      typeLabel: meta.label,
                      label: r.label || meta.label,
                      icon: meta.icon,
                      url: r.url,
                      downloadable: meta.downloadable,
                    };
                  }),
                  ...(youtube
                    ? [
                        {
                          key: "youtube",
                          type: "youtube",
                          typeLabel: "YouTube",
                          label: "YouTube",
                          icon: "📺",
                          url: youtube,
                          downloadable: false,
                        },
                      ]
                    : []),
                ].sort((a, b) => (RESOURCE_ORDER[a.type] ?? 99) - (RESOURCE_ORDER[b.type] ?? 99));

                if (items.length === 0) {
                  return (
                    <div className="epata-resource-empty">
                      <p>No downloadable resources or links available for this lesson.</p>
                    </div>
                  );
                }

                return (
                  <div className="epata-resource-list">
                    {items.map((item) => {
                      const isCopied = copiedResourceKey === item.key;
                      const showTypeBadge = item.label !== item.typeLabel;
                      return (
                        <div key={item.key} className="epata-resource-item">
                          {/* Row 1: Source Type (separate header row) */}
                          <div className="epata-resource-source-row">
                            <span className="epata-resource-icon" aria-hidden="true">{item.icon}</span>
                            <span className="epata-resource-type-tag">{item.typeLabel}</span>
                          </div>

                          {/* Row 2: Full Resource Name */}
                          {showTypeBadge && (
                            <div className="epata-resource-name">{item.label}</div>
                          )}

                          {/* Row 3: Action Buttons (Read, Copy, Download / Open) */}
                          <div className="epata-resource-actions">
                            {(item.type === "markdown" || item.type === "docx") && (
                              <button
                                type="button"
                                className="epata-resource-read-btn"
                                onClick={() => {
                                  const targetLesson = downloadModalLesson;
                                  setDownloadModalLesson(null);
                                  if (item.type === "markdown") {
                                    setActiveMarkdownLesson({
                                      ...targetLesson,
                                      markdownUrl: item.url,
                                      title: showTypeBadge ? `${targetLesson.title} — ${item.label}` : targetLesson.title,
                                    });
                                  } else {
                                    setActiveDocxLesson({
                                      ...targetLesson,
                                      docxUrl: item.url,
                                      title: showTypeBadge ? `${targetLesson.title} — ${item.label}` : targetLesson.title,
                                    });
                                  }
                                }}
                                title={`Read ${item.label} in Book Reader`}
                                aria-label={`Read ${item.label} in Book Reader`}
                              >
                                <BookOpen size={16} />
                                <span className="epata-resource-btn-label">Read</span>
                              </button>
                            )}

                            <button
                              type="button"
                              className={`epata-resource-action-btn copy-btn ${isCopied ? "is-copied" : ""}`}
                              onClick={() => handleCopyResourceUrl(item.key, item.url, item.label)}
                              title={isCopied ? "Copied!" : `Copy ${item.label} Link`}
                              aria-label={isCopied ? "Copied!" : `Copy ${item.label} Link`}
                            >
                              {isCopied ? <Check size={16} /> : <Copy size={16} />}
                              <span className="epata-resource-btn-label">{isCopied ? "Copied" : "Copy"}</span>
                            </button>

                            {item.type === "url" && isJsonResourceUrl(item.url) && (
                              <button
                                type="button"
                                className="epata-resource-action-btn"
                                title={`Download ${item.label} (.json)`}
                                aria-label={`Download ${item.label}`}
                                onClick={() => void downloadResourceSafely(item.url, `${downloadModalLesson.id || "resource"}.json`)}
                              >
                                <Download size={16} />
                                <span className="epata-resource-btn-label">Download</span>
                              </button>
                            )}

                            {item.type === "markdown" ? (
                              <button
                                type="button"
                                className="epata-resource-action-btn open-btn"
                                title={`Open ${item.label} as PDF`}
                                aria-label={`PDF ${item.label}`}
                                disabled={pdfLoadingKey === item.key}
                                onClick={() => {
                                  const pdfTitle = showTypeBadge
                                    ? `${downloadModalLesson.title} — ${item.label}`
                                    : downloadModalLesson.title;
                                  void handleOpenMarkdownPdf(item.key, item.url, pdfTitle);
                                }}
                              >
                                <FileText size={16} />
                                <span className="epata-resource-btn-label">{pdfLoadingKey === item.key ? "Preparing..." : "PDF"}</span>
                              </button>
                            ) : (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="epata-resource-action-btn open-btn"
                                title={item.downloadable ? `Download ${item.label}` : `Open ${item.label}`}
                                aria-label={item.downloadable ? `Download ${item.label}` : `Open ${item.label}`}
                                download={item.downloadable}
                              >
                                {item.downloadable ? <Download size={16} /> : <ExternalLink size={16} />}
                                <span className="epata-resource-btn-label">{item.downloadable ? "Download" : "Open"}</span>
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            <div className="epata-resource-modal-footer">
              <button
                type="button"
                className="epata-resource-modal-done-btn"
                onClick={() => setDownloadModalLesson(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Action Toast Pill (e.g. copied share link) */}
      {toastMessage && (
        <div className="epata-toast-container" role="status" aria-live="polite">
          <div className="epata-toast-pill">
            <span className="epata-toast-icon">🔗</span>
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
    </div>
  );
}
