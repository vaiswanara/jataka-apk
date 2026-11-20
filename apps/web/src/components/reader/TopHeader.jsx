import React, { useState, useRef, useEffect, useMemo } from 'react';
import { X, Search, Type, Bookmark, Volume2, Maximize, Minimize, StickyNote, CheckCircle2 } from 'lucide-react';

export function TopHeader({
  visible,
  title,
  language = 'english',
  theme,
  onThemeChange,
  fontFamily,
  onFontFamilyChange,
  fontSize,
  onFontSizeChange,
  pageWidth,
  onPageWidthChange,
  lineHeight = 'normal',
  onLineHeightChange,
  readingMode = 'swipe',
  onReadingModeChange,
  onClose,
  onToggleSearch,
  onAddBookmark,
  onToggleTts,
  isTtsActive,
  bookmarkSaved,
  onToggleNotes,
  isCompleted = false,
  onToggleCompleted
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const popoverRef = useRef(null);

  // Available fonts based on active chapter language
  const availableFonts = useMemo(() => {
    const lang = (language || '').toLowerCase().trim();
    if (lang.includes('kannada') || lang === 'ka') {
      return [
        { id: 'kedage', label: 'Kedage' },
        { id: 'noto-kannada', label: 'Noto Sans' },
        { id: 'baloo-tamma', label: 'Baloo Tamma' }
      ];
    }
    if (lang.includes('telugu') || lang === 'te') {
      return [
        { id: 'mallanna', label: 'Mallanna' },
        { id: 'suravaram', label: 'Suravaram' },
        { id: 'noto-telugu', label: 'Noto Sans' }
      ];
    }
    return [
      { id: 'sans', label: 'Sans (Inter)' },
      { id: 'serif', label: 'Serif (Lora)' },
      { id: 'display', label: 'Display (Outfit)' }
    ];
  }, [language]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target) && !e.target.closest('#btn-appearance-settings')) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  return (
    <header className={`app-header ${visible ? 'visible' : ''}`}>
      {/* Left: Home / Close Button & 2-row Title */}
      <div className="header-left">
        <button className="icon-btn" onClick={onClose} title="Close Reader" aria-label="Close Reader">
          <X size={22} />
        </button>
        <div className="header-title-container">
          <div className="header-title" title={title}>{title}</div>
        </div>
      </div>

      {/* Right: Tools & Appearance */}
      <div className="header-right">
        <button className="icon-btn" onClick={onToggleNotes} title="Personal Study Notes">
          <StickyNote size={20} />
        </button>

        <button className="icon-btn" onClick={onToggleSearch} title="Search in Document">
          <Search size={20} />
        </button>

        {onToggleCompleted && (
          <button
            className="icon-btn"
            onClick={onToggleCompleted}
            title={isCompleted ? 'Marked as Completed (Click to undo)' : 'Mark Lesson as Completed'}
            style={{ color: isCompleted ? '#16a34a' : '' }}
          >
            <CheckCircle2 size={20} />
          </button>
        )}

        <button 
          id="btn-appearance-settings"
          className="icon-btn" 
          onClick={(e) => { e.stopPropagation(); setSettingsOpen(!settingsOpen); }} 
          title="Reader Settings (Themes, Fonts, Size, Mode)"
        >
          <Type size={20} />
        </button>

        <button 
          className="icon-btn" 
          onClick={onAddBookmark} 
          title="Add Bookmark"
          style={{ color: bookmarkSaved ? 'var(--accent-color)' : '' }}
        >
          <Bookmark size={20} />
        </button>

        <button 
          className="icon-btn" 
          onClick={onToggleTts} 
          title="Read Aloud (TTS)"
          style={{ color: isTtsActive ? 'var(--accent-color)' : '' }}
        >
          <Volume2 size={20} />
        </button>

        <button className="icon-btn" onClick={toggleFullscreen} title="Toggle Fullscreen">
          {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
        </button>
      </div>

      {/* Appearance Settings Popover */}
      {settingsOpen && (
        <div ref={popoverRef} className="settings-popover active" onClick={(e) => e.stopPropagation()}>
          {/* Themes */}
          <div className="setting-row">
            <label className="setting-label">Theme</label>
            <div className="theme-pill-group">
              {['light', 'sepia', 'dark', 'nord'].map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`theme-pill ${theme === t ? 'active' : ''}`}
                  onClick={() => onThemeChange(t)}
                >
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Font Family */}
          <div className="setting-row">
            <label className="setting-label">Font Family</label>
            <div className="font-pill-group">
              {availableFonts.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`font-pill ${fontFamily === f.id ? 'active' : ''}`}
                  onClick={() => onFontFamilyChange(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Font Size */}
          <div className="setting-row">
            <label className="setting-label">Font Size</label>
            <div className="font-size-control">
              <button 
                type="button" 
                className="font-size-btn" 
                onClick={() => onFontSizeChange(Math.max(14, fontSize - 1))}
              >
                -
              </button>
              <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{fontSize}px</span>
              <button 
                type="button" 
                className="font-size-btn" 
                onClick={() => onFontSizeChange(Math.min(28, fontSize + 1))}
              >
                +
              </button>
            </div>
          </div>

          {/* Reading Width */}
          <div className="setting-row">
            <label className="setting-label">Page Width</label>
            <div className="width-btn-group">
              {[
                { id: 'narrow', label: 'Narrow' },
                { id: 'normal', label: 'Normal' },
                { id: 'wide', label: 'Wide' }
              ].map((w) => (
                <button
                  key={w.id}
                  type="button"
                  className={`width-btn ${pageWidth === w.id ? 'active' : ''}`}
                  onClick={() => onPageWidthChange(w.id)}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          {/* Line Spacing */}
          <div className="setting-row">
            <label className="setting-label">Line Spacing</label>
            <div className="width-btn-group">
              {[
                { id: 'compact', label: 'Compact' },
                { id: 'normal', label: 'Normal' },
                { id: 'relaxed', label: 'Relaxed' }
              ].map((ls) => (
                <button
                  key={ls.id}
                  type="button"
                  className={`width-btn ${lineHeight === ls.id ? 'active' : ''}`}
                  onClick={() => onLineHeightChange(ls.id)}
                >
                  {ls.label}
                </button>
              ))}
            </div>
          </div>

          {/* Navigation Mode: Swipe vs Scroll */}
          <div className="setting-row">
            <label className="setting-label">Page Navigation</label>
            <div className="width-btn-group">
              {[
                { id: 'swipe', label: 'Swipe (Pages)' },
                { id: 'scroll', label: 'Scroll (Continuous)' }
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`width-btn ${readingMode === m.id ? 'active' : ''}`}
                  onClick={() => onReadingModeChange(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
