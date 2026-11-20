import React from 'react';
import { Menu } from 'lucide-react';

export function UnifiedBottomBar({
  visible,
  currentPage,
  totalPages,
  onPageChange,
  readingMode = 'swipe',
  scrollPercent = 0,
  onScrollPercentChange,
  onToggleToc,
  prevChapter,
  nextChapter,
  onNavigateChapter
}) {
  const isScroll = readingMode === 'scroll';

  return (
    <div className={`app-bottom-bar ${visible ? 'visible' : ''}`}>
      {/* Left: Table of Contents Hamburger Button */}
      <button 
        className="icon-btn" 
        onClick={onToggleToc} 
        title="Table of Contents & Bookmarks"
        aria-label="Table of Contents"
      >
        <Menu size={22} />
      </button>

      {/* Center: Range Scrubber Slider (~70% space) */}
      <div className="bottom-scrubber-container">
        {isScroll ? (
          <input
            type="range"
            className="play-scrubber"
            min={0}
            max={100}
            value={scrollPercent}
            onChange={(e) => onScrollPercentChange(parseInt(e.target.value, 10))}
            aria-label="Scroll Progress Scrubber"
          />
        ) : (
          <input
            type="range"
            className="play-scrubber"
            min={1}
            max={Math.max(1, totalPages)}
            value={currentPage}
            onChange={(e) => onPageChange(parseInt(e.target.value, 10))}
            aria-label="Page Scrubber"
          />
        )}
      </div>

      {/* Right: Counter Badge & Prev / Next Chapter Buttons */}
      <div className="bottom-right-group">
        <div className="page-counter-badge">
          {isScroll ? `${scrollPercent}%` : `${currentPage} / ${totalPages}`}
        </div>

        {prevChapter && (
          <button
            className="chapter-nav-inline-btn"
            onClick={() => onNavigateChapter(prevChapter)}
            title={`Go to previous chapter (${prevChapter.chapter}: ${prevChapter.title || ''})`}
          >
            <span>← Prev</span>
          </button>
        )}

        {nextChapter && (
          <button
            className="chapter-nav-inline-btn"
            onClick={() => onNavigateChapter(nextChapter)}
            title={`Go to next chapter (${nextChapter.chapter}: ${nextChapter.title || ''})`}
          >
            <span>Next →</span>
          </button>
        )}
      </div>
    </div>
  );
}
