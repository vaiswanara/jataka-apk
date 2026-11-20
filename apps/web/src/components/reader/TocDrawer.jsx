import React, { useState } from 'react';
import { X, Bookmark, List, Highlighter, Trash2 } from 'lucide-react';

export function TocDrawer({
  isOpen,
  onClose,
  headings,
  onNavigateHeading,
  bookmarks,
  onNavigateBookmark,
  onDeleteBookmark,
  highlights = [],
  onDeleteHighlight,
  onNavigateHighlight
}) {
  const [activeTab, setActiveTab] = useState('toc');

  return (
    <>
      <div className={`drawer-backdrop ${isOpen ? 'active' : ''}`} onClick={onClose} />
      <div className={`side-drawer ${isOpen ? 'active' : ''}`}>
        <div className="drawer-header">
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Contents & Study Tools
          </h3>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="drawer-tabs">
          <button 
            className={`drawer-tab ${activeTab === 'toc' ? 'active' : ''}`} 
            onClick={() => setActiveTab('toc')}
          >
            <List size={14} style={{ display: 'inline', marginRight: 4 }} />
            <span>TOC</span>
          </button>
          <button 
            className={`drawer-tab ${activeTab === 'bookmarks' ? 'active' : ''}`} 
            onClick={() => setActiveTab('bookmarks')}
          >
            <Bookmark size={14} style={{ display: 'inline', marginRight: 4 }} />
            <span>Bookmarks ({bookmarks.length})</span>
          </button>
          <button 
            className={`drawer-tab ${activeTab === 'highlights' ? 'active' : ''}`} 
            onClick={() => setActiveTab('highlights')}
          >
            <Highlighter size={14} style={{ display: 'inline', marginRight: 4 }} />
            <span>Notes ({highlights.length})</span>
          </button>
        </div>

        <div className="drawer-content">
          {activeTab === 'toc' && (
            headings && headings.length > 0 ? (
              headings.map((h, i) => (
                <div
                  key={i}
                  className={`toc-item level-${h.level || 1}`}
                  onClick={() => {
                    onNavigateHeading(h);
                    onClose();
                  }}
                >
                  {h.text}
                </div>
              ))
            ) : (
              <div className="empty-drawer-msg">No headings found in document.</div>
            )
          )}

          {activeTab === 'bookmarks' && (
            bookmarks && bookmarks.length > 0 ? (
              bookmarks.map((b, i) => (
                <div
                  key={i}
                  className="bookmark-item"
                  onClick={() => {
                    onNavigateBookmark(b.page);
                    onClose();
                  }}
                >
                  <div className="bookmark-info">
                    <span className="bookmark-page-badge">Page {b.page}</span>
                    <p className="bookmark-snippet">{b.snippet || 'Saved reading bookmark'}</p>
                  </div>
                  <button
                    className="btn-delete-bookmark"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteBookmark(i);
                    }}
                    title="Delete Bookmark"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))
            ) : (
              <div className="empty-drawer-msg">No bookmarks added yet. Tap the bookmark icon in header to add.</div>
            )
          )}

          {activeTab === 'highlights' && (
            highlights && highlights.length > 0 ? (
              highlights.map((h, i) => (
                <div
                  key={i}
                  className="bookmark-item"
                  style={{ borderLeft: `4px solid ${h.color || '#ffeb3b'}` }}
                  onClick={() => {
                    if (onNavigateHighlight) onNavigateHighlight(h);
                    onClose();
                  }}
                >
                  <div className="bookmark-info">
                    <span className="bookmark-page-badge" style={{ backgroundColor: h.color || '#ffeb3b', color: '#000' }}>
                      {h.page ? `Page ${h.page}` : 'Note'}
                    </span>
                    <p className="bookmark-snippet" style={{ fontStyle: 'italic', marginTop: 4 }}>
                      "{h.text}"
                    </p>
                    {h.note && (
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                        📝 {h.note}
                      </p>
                    )}
                  </div>
                  <button
                    className="btn-delete-bookmark"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onDeleteHighlight) onDeleteHighlight(i);
                    }}
                    title="Delete Note"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))
            ) : (
              <div className="empty-drawer-msg">No highlighted notes yet. Select any text while reading to highlight!</div>
            )
          )}
        </div>
      </div>
    </>
  );
}
