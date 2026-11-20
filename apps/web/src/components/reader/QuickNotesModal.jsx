import React, { useState, useEffect, useRef } from 'react';
import { X, Check, Copy, Trash2, Calendar, List, StickyNote } from 'lucide-react';

export function QuickNotesModal({ isOpen, onClose, chapterInfo }) {
  const chapterId = chapterInfo?.chapter || 'Chapter';
  const chapterTitle = chapterInfo?.title || '';
  const storageKey = `epata_notes_${chapterId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  const [noteText, setNoteText] = useState('');
  const [savedStatus, setSavedStatus] = useState('Saved');
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef(null);

  // Load notes on mount / chapter change
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      setNoteText(saved || '');
    } catch {}
  }, [storageKey]);

  // Auto-focus when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
        }
      }, 150);
    }
  }, [isOpen]);

  const handleChange = (e) => {
    const val = e.target.value;
    setNoteText(val);
    setSavedStatus('Saving...');
    try {
      localStorage.setItem(storageKey, val);
      setSavedStatus('Saved');
    } catch {
      setSavedStatus('Error saving');
    }
  };

  const handleInsertDate = () => {
    const dateStr = `\n[${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}] `;
    const updated = (noteText ? noteText + dateStr : dateStr.trim());
    setNoteText(updated);
    localStorage.setItem(storageKey, updated);
  };

  const handleInsertBullet = () => {
    const bullet = `\n• `;
    const updated = (noteText ? noteText + bullet : '• ');
    setNoteText(updated);
    localStorage.setItem(storageKey, updated);
  };

  const handleCopyNote = () => {
    if (!noteText.trim()) return;
    navigator.clipboard.writeText(noteText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleClearNote = () => {
    if (!noteText.trim()) return;
    if (window.confirm('Clear your personal notes for this chapter?')) {
      setNoteText('');
      localStorage.removeItem(storageKey);
    }
  };

  if (!isOpen) return null;

  const wordCount = noteText.trim() ? noteText.trim().split(/\s+/).length : 0;
  const charCount = noteText.length;

  return (
    <div className="quick-notes-overlay" onClick={onClose}>
      <div className="quick-notes-card" onClick={(e) => e.stopPropagation()}>
        
        {/* Header */}
        <div className="quick-notes-header">
          <div className="quick-notes-title-box">
            <div className="quick-notes-badge">
              <StickyNote size={15} />
              <span>Personal Notes</span>
            </div>
            <h3 className="quick-notes-chapter">{chapterId}: {chapterTitle}</h3>
          </div>
          <button className="quick-notes-close-btn" onClick={onClose} title="Close Notes">
            <X size={18} />
          </button>
        </div>

        {/* Toolbar */}
        <div className="quick-notes-toolbar">
          <div className="toolbar-left">
            <button 
              type="button" 
              className="notes-tool-btn" 
              onClick={handleInsertDate}
              title="Insert Date Stamp"
            >
              <Calendar size={14} />
              <span>Date</span>
            </button>
            <button 
              type="button" 
              className="notes-tool-btn" 
              onClick={handleInsertBullet}
              title="Insert Bullet Point"
            >
              <List size={14} />
              <span>Bullet</span>
            </button>
          </div>

          <div className="toolbar-right">
            <button 
              type="button" 
              className="notes-tool-btn" 
              onClick={handleCopyNote}
              disabled={!noteText.trim()}
              title="Copy notes to clipboard"
            >
              {copied ? <Check size={14} color="#1e8e3e" /> : <Copy size={14} />}
              <span>{copied ? 'Copied!' : 'Copy'}</span>
            </button>
            <button 
              type="button" 
              className="notes-tool-btn danger" 
              onClick={handleClearNote}
              disabled={!noteText.trim()}
              title="Clear all notes"
            >
              <Trash2 size={14} />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {/* Note Textarea */}
        <textarea
          ref={textareaRef}
          className="quick-notes-textarea"
          placeholder="Type your personal study notes, sloka meanings, doubts, or key takeaways here... (auto-saved locally)"
          value={noteText}
          onChange={handleChange}
        />

        {/* Footer */}
        <div className="quick-notes-footer">
          <span className="notes-counter">{wordCount} words • {charCount} chars</span>
          <span className="notes-save-status">
            <Check size={13} />
            <span>{savedStatus} locally</span>
          </span>
        </div>

      </div>
    </div>
  );
}
