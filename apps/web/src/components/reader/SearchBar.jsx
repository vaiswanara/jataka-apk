import React, { useState, useEffect, useRef } from 'react';
import { Search, ChevronUp, ChevronDown, X } from 'lucide-react';

export function SearchBar({ isOpen, onClose, onSearch, currentMatch, totalMatches, onNext, onPrev }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      onSearch('');
    }
  }, [isOpen]);

  const handleChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    onSearch(val);
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'absolute',
      top: 68,
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 140,
      background: 'var(--bg-surface)',
      border: '1px solid var(--border-color)',
      borderRadius: 24,
      boxShadow: 'var(--shadow-lg)',
      padding: '0.4rem 0.8rem',
      display: 'flex',
      alignItems: 'center',
      gap: '0.5rem',
      maxWidth: '90vw',
      width: 380,
      animation: 'fadeIn 0.2s ease'
    }}>
      <Search size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
      <input
        ref={inputRef}
        type="text"
        placeholder="Find in document..."
        value={query}
        onChange={handleChange}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (e.shiftKey) {
              onPrev();
            } else {
              onNext();
            }
          } else if (e.key === 'Escape') {
            onClose();
          }
        }}
        style={{
          border: 'none',
          background: 'none',
          outline: 'none',
          color: 'var(--text-primary)',
          fontSize: '0.88rem',
          flex: 1
        }}
      />
      {query && (
        <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', userSelect: 'none' }}>
          {totalMatches > 0 ? `${currentMatch}/${totalMatches}` : '0 results'}
        </span>
      )}
      <button 
        className="icon-btn" 
        onClick={onPrev} 
        style={{ width: 28, height: 28, opacity: totalMatches === 0 ? 0.4 : 1, cursor: totalMatches === 0 ? 'default' : 'pointer' }} 
        disabled={totalMatches === 0}
        title="Previous match (Shift+Enter)"
      >
        <ChevronUp size={16} />
      </button>
      <button 
        className="icon-btn" 
        onClick={onNext} 
        style={{ width: 28, height: 28, opacity: totalMatches === 0 ? 0.4 : 1, cursor: totalMatches === 0 ? 'default' : 'pointer' }} 
        disabled={totalMatches === 0}
        title="Next match (Enter)"
      >
        <ChevronDown size={16} />
      </button>
      <button 
        className="icon-btn" 
        onClick={onClose} 
        style={{ width: 28, height: 28 }}
        title="Close Search (Esc)"
      >
        <X size={16} />
      </button>
    </div>
  );
}
