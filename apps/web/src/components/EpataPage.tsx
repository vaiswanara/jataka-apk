import { useState, useEffect, useRef, useMemo } from "react";
import { BookOpen, FileText, Globe, Share2, Download, Copy, Check, ExternalLink, Play, Search } from "lucide-react";
import { DocxReaderModal } from "./DocxReaderModal";
import {
  loadLessons,
  readWatchProgress,
  readBookmarks,
  toggleLessonBookmark,
  updateSingleLessonProgress,
  readLastPlaylist,
  saveLastPlaylist,
  readLastLessonId,
  saveLastLessonId,
  type Lesson,
  type WatchProgressMap,
  type BookmarksMap,
} from "../lib/epata";
import { lessonPlayback, nextCourseLesson, selectLessons, type LessonFilter, type LessonScope } from "../lib/epataBrowse";
import "../styles/epata.css";

interface EpataPageProps {
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSidebar?: () => void;
}

const LESSON_FILTERS: { id: LessonFilter; label: string }[] = [
  { id: "all", label: "All Lessons" },
  { id: "favorites", label: "Bookmarks" },
  { id: "notes", label: "With Notes" },
  { id: "unwatched", label: "Unwatched" },
  { id: "completed", label: "Completed" },
];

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
  const [searchScope, setSearchScope] = useState<LessonScope>("course");
  const [activeTab, setActiveTab] = useState<LessonFilter>("all");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  // User learning state
  const [progress, setProgress] = useState<WatchProgressMap>(readWatchProgress);
  const [bookmarks, setBookmarks] = useState<BookmarksMap>(readBookmarks);
  const [lastLessonId, setLastLessonId] = useState<string>(readLastLessonId);

  // Active Video Modal State
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);

  // Active DOCX Book Reader Modal State
  const [activeDocxLesson, setActiveDocxLesson] = useState<Lesson | null>(null);

  // Active Download & Copy Resources Modal State
  const [downloadModalLesson, setDownloadModalLesson] = useState<Lesson | null>(null);
  const [copiedResourceKey, setCopiedResourceKey] = useState<string | null>(null);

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
        const uniquePlaylists = Array.from(new Set(list.filter((l) => l.status === "ON").map((l) => l.playlist))).filter(Boolean);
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
    return Array.from(new Set(lessons.filter((l) => l.status === "ON").map((l) => l.playlist))).filter(Boolean);
  }, [lessons]);

  // Lessons belonging to the selected playlist (or all if favorites cross-course)
  const currentCourseLessons = useMemo(() => {
    return lessons.filter((l) => l.status === "ON" && l.playlist === selectedPlaylist);
  }, [lessons, selectedPlaylist]);

  // Filtered & Sorted Lessons
  const effectiveScope = activeTab === "favorites" ? "all" : searchScope;
  const canBrowse = Boolean(selectedPlaylist) || effectiveScope === "all";
  const displayLessons = useMemo(() => selectLessons(lessons, {
    playlist: selectedPlaylist, query: searchQuery, scope: effectiveScope, filter: activeTab,
    progress, bookmarks, reverse: sortOrder === "desc",
  }), [lessons, selectedPlaylist, searchQuery, effectiveScope, activeTab, progress, bookmarks, sortOrder]);

  // Stats for the active course
  const totalLessonsInCourse = currentCourseLessons.filter(({ videoId }) => videoId).length;
  const watchedLessonsInCourse = useMemo(() => {
    return currentCourseLessons.filter((l) => l.videoId && progress[l.videoId]?.watched).length;
  }, [currentCourseLessons, progress]);

  const courseCompletionPercent =
    totalLessonsInCourse > 0
      ? Math.round((watchedLessonsInCourse / totalLessonsInCourse) * 100)
      : 0;

  const resumeCandidate = nextCourseLesson(currentCourseLessons, progress, lastLessonId);
  const resumeAction = lessonPlayback(resumeCandidate?.videoId ? progress[resumeCandidate.videoId] : undefined);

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

  const saveActivePosition = () => {
    if (!activeLesson?.videoId || !playerRef.current?.getCurrentTime) return;
    const time = playerRef.current.getCurrentTime();
    const duration = playerRef.current.getDuration();
    if (duration > 0 && Number.isFinite(time) && time >= 1) {
      setProgress(updateSingleLessonProgress(activeLesson.videoId, time, duration));
    }
  };

  // Open Video Player Modal
  const handleOpenVideo = (lesson: Lesson) => {
    if (activeLesson?.videoId !== lesson.videoId) saveActivePosition();
    setActiveLesson(lesson);
    if (lesson.videoId) {
      saveLastLessonId(lesson.id || lesson.videoId);
      setLastLessonId(lesson.id || lesson.videoId);
    }
  };

  // Close Video Player Modal
  const handleCloseVideo = () => {
    saveActivePosition();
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
    const { start } = lessonPlayback(progress[vid]);
    let hasPlayed = false;

    const recordPosition = (player: NonNullable<typeof playerRef.current>, finished = false) => {
      if (player !== playerRef.current || !hasPlayed) return;
      const time = player.getCurrentTime();
      const duration = player.getDuration();
      if (duration > 0 && Number.isFinite(time) && (time >= 1 || finished)) {
        setProgress(updateSingleLessonProgress(vid, time, duration, finished ? true : undefined));
      }
    };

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
          start,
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
            if (event.target !== playerRef.current) return;
            const PLAYING = 1;
            const ENDED = 0;

            if (progressTimerRef.current) clearInterval(progressTimerRef.current);
            if (event.data === PLAYING) {
              hasPlayed = true;
              progressTimerRef.current = setInterval(() => recordPosition(event.target), 5000);
            } else {
              recordPosition(event.target, event.data === ENDED);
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
      if (window.onYouTubeIframeAPIReady === initPlayer) window.onYouTubeIframeAPIReady = () => {};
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
      {/* Top Application Header without Hamburger and Dark/Light toggle */}
      <header className="jataka-top-nav">
        <div className="nav-brand">
          <div className="brand-logo-wrap">
            <img src="./logo.png" alt="e-Jataka Logo" className="brand-logo-img" />
          </div>

          <div>
            <h1 className="brand-title">Lessons</h1>
            <p className="brand-subtitle">Vedic Astrology Learning & Recorded Classes</p>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="epata-main-container">
        <section className="epata-course-banner" aria-label="Course overview and progress">
          <label className="epata-course-picker">
            <span>Course</span>
            <select
              className="epata-course-select"
              value={selectedPlaylist}
              onChange={(event) => handleSelectPlaylist(event.target.value)}
            >
              <option value="">Choose a course</option>
              {playlists.map((playlist) => <option key={playlist}>{playlist}</option>)}
            </select>
          </label>

          {selectedPlaylist && totalLessonsInCourse > 0 && (
            <div className="epata-progress-panel">
              <span className="epata-progress-meta">{watchedLessonsInCourse} / {totalLessonsInCourse} videos completed</span>
              <div className="epata-course-progressbar" role="progressbar" aria-label="Course progress" aria-valuenow={courseCompletionPercent}>
                <div className="epata-course-progressbar-fill" style={{ width: `${courseCompletionPercent}%` }} />
              </div>
            </div>
          )}

          {resumeCandidate && (
            <button type="button" className="epata-resume-btn" onClick={() => handleOpenVideo(resumeCandidate)} title={resumeCandidate.title}>
              <Play size={18} aria-hidden="true" />
              <span className="epata-resume-text">
                <strong>{resumeAction.label}</strong>
                <span>{resumeCandidate.title}</span>
              </span>
            </button>
          )}
        </section>

        <section className="epata-toolbar" aria-label="Lessons search and filters">
          <div className="epata-search-row">
            <div className="epata-search-box">
              <Search size={18} className="epata-search-icon" aria-hidden="true" />
              <input
                type="text"
                className="epata-search-input"
                placeholder="Search title or code"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                aria-label="Search lessons"
              />
              {searchQuery && (
                <button type="button" className="epata-search-clear" onClick={() => setSearchQuery("")} aria-label="Clear search query">&times;</button>
              )}
            </div>
            <select
              className="epata-course-select epata-search-scope"
              aria-label="Search scope"
              value={effectiveScope}
              onChange={(event) => setSearchScope(event.target.value === "all" ? "all" : "course")}
              disabled={activeTab === "favorites"}
            >
              <option value="course">This Course</option>
              <option value="all">All Courses</option>
            </select>
          </div>

          <div className="epata-filter-chips" role="group" aria-label="Lesson filters">
            {LESSON_FILTERS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={`epata-chip ${activeTab === id ? "active" : ""}`}
                onClick={() => setActiveTab(id)}
                aria-pressed={activeTab === id}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className="epata-chip epata-sort-chip"
              onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
              title="Toggle lesson order"
            >
              {sortOrder === "asc" ? "Course Order" : "Reverse Order"}
            </button>
          </div>
        </section>

        {/* Count Bar */}
        <div className="epata-lessons-count-bar" role="status">
          {canBrowse ? (
            <span>
              Showing <strong>{displayLessons.length}</strong>{" "}
              {displayLessons.length === 1 ? "lesson" : "lessons"}
            </span>
          ) : (
            <span>Please select a course to view lessons</span>
          )}
          {activeTab === "favorites" && <span>Bookmarks across courses</span>}
        </div>

        {/* Lessons Cards Grid */}
        {loading ? (
          <div className="epata-empty-state">
            <div className="epata-empty-icon">⏳</div>
            <h3 className="epata-empty-title">Loading Vedic Lessons...</h3>
            <p className="epata-empty-desc">Please wait while the course catalog is being prepared.</p>
          </div>
        ) : !canBrowse ? (
          <div className="epata-empty-state">
            <div className="epata-empty-icon">🎓</div>
            <h3 className="epata-empty-title">Choose Course</h3>
            <p className="epata-empty-desc">
              Choose a course above, or select All Courses to search the catalog.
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
              const playback = lessonPlayback(vid ? progress[vid] : undefined);
              const codedTitle = /^([A-Za-z]+[0-9]+[A-Za-z]?)\s*:\s*(.+)$/u.exec(lesson.title);
              const title = codedTitle?.[2] ?? lesson.title;
              const thumbnail = lesson.thumbnail || (vid ? `https://img.youtube.com/vi/${vid}/mqdefault.jpg` : "");

              return (
                <article key={lesson.id} className="epata-card">
                  <div className="epata-card-thumb-wrap">
                    {vid ? (
                      <button type="button" className="epata-card-thumb-play" onClick={() => handleOpenVideo(lesson)} aria-label={`Play lesson: ${lesson.title}`}>
                        <img src={thumbnail} alt="" className="epata-card-thumb" loading="lazy" />
                        <span className="epata-play-overlay" aria-hidden="true"><Play size={18} /></span>
                      </button>
                    ) : thumbnail ? (
                      <img src={thumbnail} alt="" className="epata-card-thumb" loading="lazy" />
                    ) : <BookOpen size={22} className="epata-card-placeholder" aria-hidden="true" />}

                    {vid && (
                      <button
                        type="button"
                        className={`epata-card-star-btn ${isBookmarked ? "active" : ""}`}
                        onClick={(e) => handleToggleBookmark(e, vid)}
                        title={isBookmarked ? "Remove Bookmark" : "Add to Bookmarks"}
                        aria-label="Bookmark lesson"
                        aria-pressed={isBookmarked}
                      >
                        ★
                      </button>
                    )}

                    {watchPercent > 0 && !isWatched && (
                      <div className="epata-card-progress">
                        <div className="epata-card-progress-fill" style={{ width: `${watchPercent}%` }} />
                      </div>
                    )}
                  </div>

                  <div className="epata-card-body">
                    {(codedTitle || isWatched || playback.inProgress) && (
                      <div className="epata-card-meta">
                        {codedTitle && <span className="epata-lesson-code">{codedTitle[1]}</span>}
                        {isWatched ? <span className="epata-card-status-badge">Completed</span>
                          : playback.inProgress && <span className="epata-card-status-badge in-progress">In progress</span>}
                      </div>
                    )}
                    <h3 className="epata-card-title" title={lesson.title}>{title}</h3>
                    {effectiveScope === "all" && <p className="epata-card-course">{lesson.playlist}</p>}

                    <div className="epata-card-footer">
                      <div className="epata-card-doc-actions">
                        {/* DOCX Book Reader Icon (Only shown if docxUrl exists, icon only) */}
                        {(lesson.docxUrl || ((lesson.title?.includes("KA01") || lesson.id?.includes("QSoXOqu8Z8E")) ? "https://epata-notes.pages.dev/kannada/astrology/2025/KA01.docx" : "")) && (
                          <button
                            type="button"
                            className="epata-card-icon-btn docx-btn"
                            onClick={() => setActiveDocxLesson({
                              ...lesson,
                              docxUrl: lesson.docxUrl || "https://epata-notes.pages.dev/kannada/astrology/2025/KA01.docx"
                            })}
                            title="Read Study Notes (DOCX)"
                            aria-label="Read Study Notes in Book Reader"
                          >
                            <BookOpen size={17} />
                          </button>
                        )}

                        {/* PDF Viewer Icon (Only shown if pdfLink exists, icon only) */}
                        {lesson.pdfLink && (
                          <a
                            href={lesson.pdfLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="epata-card-icon-btn pdf-btn"
                            title="Open PDF Notes"
                            aria-label="Open PDF Notes"
                          >
                            <FileText size={17} />
                          </a>
                        )}

                        {/* External Web Resource Link Icon (Only shown if url exists, icon only) */}
                        {(lesson.url || ((lesson.title?.includes("KA01") || lesson.id?.includes("QSoXOqu8Z8E")) ? "https://epata-notes.pages.dev" : "")) && (
                          <a
                            href={lesson.url || "https://epata-notes.pages.dev"}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="epata-card-icon-btn url-btn"
                            title={`Open Web Resource: ${lesson.url || "https://epata-notes.pages.dev"}`}
                            aria-label="Open Web Resource"
                          >
                            <Globe size={17} />
                          </a>
                        )}

                        {/* Share & Download Resources Popup Button */}
                        <button
                          type="button"
                          className="epata-card-icon-btn share-btn"
                          onClick={() => setDownloadModalLesson(lesson)}
                          title="Share & Download Links (DOCX, PDF, YouTube)"
                          aria-label="Share and download links"
                        >
                          <Share2 size={16} />
                        </button>
                      </div>

                      {vid && (
                        <button
                          type="button"
                          className={`epata-play-text-btn ${playback.inProgress ? "is-continue" : ""}`}
                          onClick={() => handleOpenVideo(lesson)}
                        >
                          <Play size={14} aria-hidden="true" /> {playback.label}
                        </button>
                      )}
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
                {(activeLesson.docxUrl || ((activeLesson.title?.includes("KA01") || activeLesson.id?.includes("QSoXOqu8Z8E")) ? "https://epata-notes.pages.dev/kannada/astrology/2025/KA01.docx" : "")) && (
                  <button
                    type="button"
                    className="epata-player-btn"
                    onClick={() => setActiveDocxLesson({
                      ...activeLesson,
                      docxUrl: activeLesson.docxUrl || "https://epata-notes.pages.dev/kannada/astrology/2025/KA01.docx"
                    })}
                    title="Read Study Notes in Book Reader"
                  >
                    📘 Read DOCX Notes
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

                {activeLesson.url && (
                  <a
                    href={activeLesson.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="epata-player-btn"
                    title="Open Web Tool / External Resource Link"
                  >
                    🌐 Web Resource ↗
                  </a>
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
                const docx =
                  downloadModalLesson.docxUrl ||
                  ((downloadModalLesson.title?.includes("KA01") ||
                    downloadModalLesson.id?.includes("QSoXOqu8Z8E"))
                    ? "https://epata-notes.pages.dev/kannada/astrology/2025/KA01.docx"
                    : "");
                const pdf = downloadModalLesson.pdfLink || "";
                const customUrl =
                  downloadModalLesson.url ||
                  ((downloadModalLesson.title?.includes("KA01") ||
                    downloadModalLesson.id?.includes("QSoXOqu8Z8E"))
                    ? "https://epata-notes.pages.dev"
                    : "");
                const youtube =
                  downloadModalLesson.videoUrl ||
                  (downloadModalLesson.videoId
                    ? `https://www.youtube.com/watch?v=${downloadModalLesson.videoId}`
                    : "");

                const items = [
                  docx && {
                    key: "docx",
                    label: "DOCX",
                    icon: "📘",
                    url: docx,
                    downloadable: true,
                  },
                  pdf && {
                    key: "pdf",
                    label: "PDF",
                    icon: "📄",
                    url: pdf,
                    downloadable: true,
                  },
                  customUrl && {
                    key: "custom",
                    label: "Web Resource",
                    icon: "🌐",
                    url: customUrl,
                    downloadable: false,
                  },
                  youtube && {
                    key: "youtube",
                    label: "YouTube",
                    icon: "📺",
                    url: youtube,
                    downloadable: false,
                  },
                ].filter(Boolean) as Array<{
                  key: string;
                  label: string;
                  icon: string;
                  url: string;
                  downloadable: boolean;
                }>;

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
                      return (
                        <div key={item.key} className="epata-resource-item">
                          <div className="epata-resource-item-info">
                            <span className="epata-resource-icon">{item.icon}</span>
                            <span className="epata-resource-name">{item.label}</span>
                          </div>

                          <div className="epata-resource-actions">
                            {/* Copy URL Icon Button */}
                            <button
                              type="button"
                              className={`epata-resource-icon-btn copy-btn ${isCopied ? "is-copied" : ""}`}
                              onClick={() => handleCopyResourceUrl(item.key, item.url, item.label)}
                              title={isCopied ? "Copied!" : `Copy ${item.label} Link`}
                              aria-label={`Copy ${item.label} Link`}
                            >
                              {isCopied ? <Check size={17} /> : <Copy size={17} />}
                            </button>

                            {/* Direct Open / Download Icon Button */}
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="epata-resource-icon-btn open-btn"
                              title={item.downloadable ? `Download ${item.label}` : `Open ${item.label}`}
                              aria-label={item.downloadable ? `Download ${item.label}` : `Open ${item.label}`}
                              download={item.downloadable}
                            >
                              {item.downloadable ? <Download size={17} /> : <ExternalLink size={17} />}
                            </a>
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
