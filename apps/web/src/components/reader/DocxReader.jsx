import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { TopHeader } from './TopHeader';
import { UnifiedBottomBar } from './UnifiedBottomBar';
import { TocDrawer } from './TocDrawer';
import { SearchBar } from './SearchBar';
import { QuickNotesModal } from './QuickNotesModal';
import { isChapterCompleted, toggleChapterCompleted, addStudyTime, addBookmark } from '../../utils/studentProgressUtils';
import '../../styles/readerThemes.css';
import '../../styles/reader.css';

// Helper to safely highlight search matches inside HTML text nodes (supports Telugu, Kannada, etc.)
function highlightTextInHtml(htmlString, searchQuery, activeMatchIndex, matchOffset = 0) {
  if (!searchQuery || !searchQuery.trim() || !htmlString) return htmlString;

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlString, 'text/html');
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, null, false);
    
    let currentMatchCount = matchOffset;
    const nodesToReplace = [];
    const escaped = searchQuery.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let node;

    while ((node = walker.nextNode())) {
      if (node.parentElement && ['SCRIPT', 'STYLE', 'BUTTON'].includes(node.parentElement.tagName)) {
        continue;
      }

      const text = node.nodeValue;
      if (!text) continue;

      const regex = new RegExp(escaped, 'gi');
      let match;
      let lastIdx = 0;
      let hasMatches = false;
      const fragments = [];

      while ((match = regex.exec(text)) !== null) {
        hasMatches = true;
        currentMatchCount++;
        const matchStart = match.index;
        const matchEnd = matchStart + match[0].length;

        if (matchStart > lastIdx) {
          fragments.push(document.createTextNode(text.substring(lastIdx, matchStart)));
        }

        const mark = document.createElement('mark');
        const isActive = currentMatchCount === activeMatchIndex;
        mark.className = isActive ? 'search-match search-match-active' : 'search-match';
        if (isActive) {
          mark.id = 'search-active-match';
        }
        mark.textContent = match[0];
        fragments.push(mark);

        lastIdx = matchEnd;
        if (regex.lastIndex === matchStart) {
          regex.lastIndex++;
        }
      }

      if (hasMatches) {
        if (lastIdx < text.length) {
          fragments.push(document.createTextNode(text.substring(lastIdx)));
        }
        nodesToReplace.push({ node, fragments });
      }
    }

    nodesToReplace.forEach(({ node, fragments }) => {
      const parent = node.parentNode;
      if (parent) {
        fragments.forEach(frag => parent.insertBefore(frag, node));
        parent.removeChild(node);
      }
    });

    return doc.body.innerHTML;
  } catch (err) {
    console.error('Highlight error:', err);
    return htmlString;
  }
}

export function DocxReader({
  documentData,
  chapterInfo,
  contextInfo,
  onClose,
  prevChapter,
  nextChapter,
  onNavigateChapter
}) {
  const [theme, setTheme] = useState('light');
  const [fontFamily, setFontFamily] = useState('sans');
  const [fontSize, setFontSize] = useState(17);
  const [lineHeight, setLineHeight] = useState('normal');
  const [pageWidth, setPageWidth] = useState('normal');
  const [readingMode, setReadingMode] = useState('swipe');

  const [controlsVisible, setControlsVisible] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pages, setPages] = useState([]);
  const [scrollPercent, setScrollPercent] = useState(0);

  const [headings, setHeadings] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [bookmarkSaved, setBookmarkSaved] = useState(false);
  const [highlights, setHighlights] = useState([]);
  const [resumeToast, setResumeToast] = useState('');

  const [isNotesOpen, setIsNotesOpen] = useState(false);
  const [isCompleted, setIsCompleted] = useState(() => isChapterCompleted(chapterInfo));

  useEffect(() => {
    setIsCompleted(isChapterCompleted(chapterInfo));
  }, [chapterInfo]);

  // Track active study reading time
  useEffect(() => {
    const startTime = Date.now();
    return () => {
      const elapsed = Math.round((Date.now() - startTime) / 1000);
      if (elapsed >= 10 && elapsed <= 7200) {
        addStudyTime(elapsed);
      }
    };
  }, []);

  const handleToggleCompleted = () => {
    if (!chapterInfo) return;
    const next = toggleChapterCompleted(chapterInfo);
    setIsCompleted(next);
    setResumeToast(next ? '✓ Lesson marked as Completed!' : 'Lesson marked as Incomplete');
    setTimeout(() => setResumeToast(''), 2000);
  };

  const hasRestoredRef = useRef(false);

  // Text selection state for highlighter
  const [selectionTooltip, setSelectionTooltip] = useState(null);

  const [isTocOpen, setIsTocOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentMatch, setCurrentMatch] = useState(0);
  const [totalMatches, setTotalMatches] = useState(0);

  const [isTtsActive, setIsTtsActive] = useState(false);
  const [ttsPlaying, setTtsPlaying] = useState(false);

  // 3D Flip Layer Refs
  const viewportRef = useRef(null);
  const scrollViewportRef = useRef(null);
  const pageLayerUnderRef = useRef(null);
  const pageLayerCurrentRef = useRef(null);
  const pageContentUnderRef = useRef(null);
  const pageContentCurrentRef = useRef(null);
  const curlFoldRef = useRef(null);

  // Gesture State Refs
  const isDraggingRef = useRef(false);
  const hasMovedRef = useRef(false);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const dragDirectionRef = useRef(null);
  const dragProgressRef = useRef(0);
  const animatingRef = useRef(false);

  const docId = useMemo(() => {
    if (chapterInfo) {
      return `${chapterInfo.language || ''}_${chapterInfo.subject || ''}_${chapterInfo.batch || ''}_${chapterInfo.chapter || ''}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    }
    return (contextInfo || documentData.name || 'default_doc').replace(/[^a-zA-Z0-9_-]/g, '_');
  }, [chapterInfo, contextInfo, documentData.name]);

  // Helper to determine language default font
  const getLanguageDefaultFont = useCallback((lang) => {
    const l = (lang || '').toLowerCase().trim();
    if (l.includes('kannada') || l === 'ka') return 'kedage';
    if (l.includes('telugu') || l === 'te') return 'mallanna';
    return 'sans';
  }, []);

  // Load preferences & Highlights from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('epata_reader_prefs_v1');
      const langDefault = getLanguageDefaultFont(chapterInfo?.language);
      
      if (saved) {
        const p = JSON.parse(saved);
        if (p.theme) setTheme(p.theme);
        if (p.fontSize) setFontSize(p.fontSize);
        if (p.lineHeight) setLineHeight(p.lineHeight);
        if (p.pageWidth) setPageWidth(p.pageWidth);
        if (p.readingMode) setReadingMode(p.readingMode);

        // Validate if saved font is applicable to current language
        const lang = (chapterInfo?.language || '').toLowerCase().trim();
        if (lang.includes('kannada')) {
          setFontFamily(['kedage', 'noto-kannada', 'baloo-tamma'].includes(p.fontFamily) ? p.fontFamily : 'kedage');
        } else if (lang.includes('telugu')) {
          setFontFamily(['mallanna', 'suravaram', 'noto-telugu'].includes(p.fontFamily) ? p.fontFamily : 'mallanna');
        } else {
          setFontFamily(['sans', 'serif', 'display'].includes(p.fontFamily) ? p.fontFamily : 'sans');
        }
      } else {
        setFontFamily(langDefault);
      }

      // Load highlights
      const savedHighlights = localStorage.getItem(`epata_highlights_${docId}`);
      if (savedHighlights) {
        setHighlights(JSON.parse(savedHighlights));
      }

      // Load bookmarks
      const savedBookmarks = localStorage.getItem(`epata_bookmarks_${docId}`);
      if (savedBookmarks) {
        setBookmarks(JSON.parse(savedBookmarks));
      }
    } catch {}
  }, [docId, chapterInfo?.language, getLanguageDefaultFont]);

  // Save preferences
  useEffect(() => {
    try {
      localStorage.setItem('epata_reader_prefs_v1', JSON.stringify({
        theme, fontFamily, fontSize, lineHeight, pageWidth, readingMode
      }));
    } catch {}
  }, [theme, fontFamily, fontSize, lineHeight, pageWidth, readingMode]);

  // Auto-Save Reading Progress (Only AFTER initial restore is complete!)
  useEffect(() => {
    if (!hasRestoredRef.current) return;
    try {
      const progressData = {
        page: currentPage,
        scrollPercent,
        readingMode,
        timestamp: Date.now()
      };
      localStorage.setItem(`epata_progress_${docId}`, JSON.stringify(progressData));
    } catch {}
  }, [currentPage, scrollPercent, readingMode, docId]);

  // Extract Headings for TOC
  useEffect(() => {
    if (!documentData?.html) return;
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = documentData.html;
    const extractedHeadings = [];
    const elements = tempDiv.querySelectorAll('h1, h2, h3, h4');
    elements.forEach((el, idx) => {
      const text = el.textContent.trim();
      if (text) {
        extractedHeadings.push({
          id: `heading-${idx}`,
          text,
          level: parseInt(el.tagName.replace('H', ''), 10) || 1
        });
      }
    });
    setHeadings(extractedHeadings);
  }, [documentData]);

  // Split document HTML into pages with sentence-aware paragraph wrapping
  useEffect(() => {
    if (!documentData?.html) return;

    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = documentData.html;

    const children = Array.from(tempDiv.children);
    if (children.length === 0) {
      setPages([documentData.html]);
      setCurrentPage(1);
      return;
    }

    const generatedPages = [];
    let currentPageBlocks = [];
    let currentCharCount = 0;

    const viewHeight = window.innerHeight;
    const viewWidth = window.innerWidth;
    const isMobile = viewWidth < 640;

    const effectiveHeight = Math.max(240, viewHeight - (isMobile ? 150 : 180));
    const lineSpacingMultiplier = lineHeight === 'compact' ? 1.48 : (lineHeight === 'relaxed' ? 2.05 : 1.75);
    const lineHeightPx = fontSize * lineSpacingMultiplier;
    const safeLinesPerPage = Math.max(8, Math.floor(effectiveHeight / lineHeightPx));
    
    const effectiveWidth = Math.min(viewWidth - (isMobile ? 24 : 50), pageWidth === 'narrow' ? 700 : (pageWidth === 'wide' ? 1120 : 900));
    const charsPerLine = Math.max(28, Math.floor(effectiveWidth / (fontSize * 0.58)));

    const targetCharsPerPage = Math.floor(safeLinesPerPage * charsPerLine * 0.86);

    const pushPage = () => {
      if (currentPageBlocks.length > 0) {
        generatedPages.push(currentPageBlocks.join(''));
        currentPageBlocks = [];
        currentCharCount = 0;
      }
    };

    children.forEach((child) => {
      const tag = child.tagName.toLowerCase();
      const text = child.textContent || '';
      const textLen = text.length;

      if (['h1', 'h2', 'h3', 'h4', 'table', 'img'].includes(tag) || textLen < 120) {
        if (currentCharCount + Math.max(textLen, 40) > targetCharsPerPage && currentPageBlocks.length > 0) {
          pushPage();
        }
        currentPageBlocks.push(child.outerHTML);
        currentCharCount += Math.max(textLen, 40);
        return;
      }

      const remainingOnPage = targetCharsPerPage - currentCharCount;
      if (textLen <= remainingOnPage) {
        currentPageBlocks.push(child.outerHTML);
        currentCharCount += textLen;
      } else {
        const sentences = text.match(/[^.!?।॥\n]+[.!?।॥\n]*/g) || [text];
        let currentChunk = [];
        let chunkLen = 0;

        sentences.forEach((sentence) => {
          const sLen = sentence.length;
          if (currentCharCount + chunkLen + sLen > targetCharsPerPage && (currentPageBlocks.length > 0 || chunkLen > 0)) {
            if (chunkLen > 0) {
              const pClass = child.className ? ` class="${child.className}"` : '';
              currentPageBlocks.push(`<p${pClass}>${currentChunk.join('')}</p>`);
            }
            pushPage();
            currentChunk = [sentence];
            chunkLen = sLen;
          } else {
            currentChunk.push(sentence);
            chunkLen += sLen;
          }
        });

        if (chunkLen > 0) {
          const pClass = child.className ? ` class="${child.className}"` : '';
          currentPageBlocks.push(`<p${pClass}>${currentChunk.join('')}</p>`);
          currentCharCount += chunkLen;
        }
      }
    });

    pushPage();

    setPages(generatedPages.length > 0 ? generatedPages : [documentData.html]);

    // Check Auto-Resume on initial load
    try {
      const saved = localStorage.getItem(`epata_progress_${docId}`);
      if (saved) {
        const p = JSON.parse(saved);
        if (p.page && p.page > 1 && p.page <= (generatedPages.length || 1)) {
          setCurrentPage(p.page);
          setResumeToast(`📖 Resumed reading from Page ${p.page}`);
          setTimeout(() => setResumeToast(''), 3200);
          hasRestoredRef.current = true;
          return;
        }
      }
    } catch {}

    setCurrentPage(1);
    hasRestoredRef.current = true;
  }, [documentData, fontSize, lineHeight, pageWidth, docId]);

  const totalPages = Math.max(1, pages.length);

  // Search Matches Distribution across pages
  const searchMatchesList = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    const list = [];
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    if (readingMode === 'swipe') {
      pages.forEach((pageHtml, pIdx) => {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = pageHtml;
        const walker = document.createTreeWalker(tempDiv, NodeFilter.SHOW_TEXT, null, false);
        let node;
        let inPageCount = 0;
        while ((node = walker.nextNode())) {
          if (node.parentElement && ['SCRIPT', 'STYLE', 'BUTTON'].includes(node.parentElement.tagName)) continue;
          const text = node.nodeValue || '';
          const regex = new RegExp(escaped, 'gi');
          let m;
          while ((m = regex.exec(text)) !== null) {
            list.push({
              globalIndex: list.length + 1,
              page: pIdx + 1,
              inPageIndex: inPageCount
            });
            inPageCount++;
            if (regex.lastIndex === m.index) regex.lastIndex++;
          }
        }
      });
    } else {
      // scroll mode: scan documentData.html
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = documentData?.html || '';
      const walker = document.createTreeWalker(tempDiv, NodeFilter.SHOW_TEXT, null, false);
      let node;
      let inPageCount = 0;
      while ((node = walker.nextNode())) {
        if (node.parentElement && ['SCRIPT', 'STYLE', 'BUTTON'].includes(node.parentElement.tagName)) continue;
        const text = node.nodeValue || '';
        const regex = new RegExp(escaped, 'gi');
        let m;
        while ((m = regex.exec(text)) !== null) {
          list.push({
            globalIndex: list.length + 1,
            page: 1,
            inPageIndex: inPageCount
          });
          inPageCount++;
          if (regex.lastIndex === m.index) regex.lastIndex++;
        }
      }
    }

    return list;
  }, [searchQuery, pages, readingMode, documentData]);

  // Generate HTML for a page with search highlights applied
  const getPageHtml = useCallback((pageIndex) => {
    if (pageIndex < 0 || pageIndex >= pages.length) return '';
    const rawHtml = pages[pageIndex] || '';
    if (!searchQuery.trim() || searchMatchesList.length === 0) return rawHtml;

    const pageNum = pageIndex + 1;
    const matchesBefore = searchMatchesList.filter(m => m.page < pageNum).length;
    return highlightTextInHtml(rawHtml, searchQuery, currentMatch, matchesBefore);
  }, [pages, searchQuery, currentMatch, searchMatchesList]);

  // Sync static page content to layer
  useEffect(() => {
    if (readingMode === 'swipe' && pageContentCurrentRef.current && pages.length > 0) {
      pageContentCurrentRef.current.innerHTML = getPageHtml(currentPage - 1);
      resetLayers();
    }
  }, [currentPage, pages, readingMode, getPageHtml]);

  const resetLayers = () => {
    if (pageLayerCurrentRef.current) {
      pageLayerCurrentRef.current.style.transform = 'none';
      pageLayerCurrentRef.current.style.clipPath = 'none';
    }
    if (pageLayerUnderRef.current) {
      pageLayerUnderRef.current.style.display = 'none';
    }
    if (curlFoldRef.current) {
      curlFoldRef.current.style.display = 'none';
      curlFoldRef.current.style.opacity = '0';
    }
    dragProgressRef.current = 0;
    isDraggingRef.current = false;
    dragDirectionRef.current = null;
  };

  // Render 3D Curl Next
  const renderDragCurlNext = useCallback((progress) => {
    // Only inject under-layer HTML ONCE when drag/turn starts, NOT on every 16ms animation frame!
    if (pageLayerUnderRef.current && pageLayerUnderRef.current.style.display !== 'flex') {
      const nextPageHtml = getPageHtml(currentPage);
      if (nextPageHtml && pageContentUnderRef.current) {
        pageContentUnderRef.current.innerHTML = nextPageHtml;
      }
      pageLayerUnderRef.current.style.display = 'flex';
    }

    const curlX = (1 - progress) * 100;
    const shadowOpacity = Math.min(1, progress * 1.5);

    if (pageLayerCurrentRef.current) {
      pageLayerCurrentRef.current.style.clipPath = `polygon(0% 0%, ${curlX}% 0%, ${Math.max(0, curlX - 8)}% 100%, 0% 100%)`;
    }

    if (curlFoldRef.current) {
      curlFoldRef.current.style.display = 'block';
      curlFoldRef.current.style.opacity = shadowOpacity;
      curlFoldRef.current.style.left = `${curlX}%`;
      curlFoldRef.current.style.transform = `translateX(-50%) translateZ(0)`;
    }
  }, [getPageHtml, currentPage]);

  // Render 3D Curl Prev
  const renderDragCurlPrev = useCallback((progress) => {
    // Only inject layer HTML ONCE when drag/turn starts, NOT on every 16ms animation frame!
    if (pageLayerUnderRef.current && pageLayerUnderRef.current.style.display !== 'flex') {
      const prevPageHtml = getPageHtml(currentPage - 2);
      if (prevPageHtml) {
        if (pageContentUnderRef.current) {
          pageContentUnderRef.current.innerHTML = getPageHtml(currentPage - 1);
        }
        if (pageContentCurrentRef.current) {
          pageContentCurrentRef.current.innerHTML = prevPageHtml;
        }
      }
      pageLayerUnderRef.current.style.display = 'flex';
    }

    const curlX = progress * 100;
    const shadowOpacity = Math.min(1, progress * 1.5);

    if (pageLayerCurrentRef.current) {
      pageLayerCurrentRef.current.style.clipPath = `polygon(0% 0%, ${curlX}% 0%, ${Math.max(0, curlX - 8)}% 100%, 0% 100%)`;
    }

    if (curlFoldRef.current) {
      curlFoldRef.current.style.display = 'block';
      curlFoldRef.current.style.opacity = shadowOpacity;
      curlFoldRef.current.style.left = `${curlX}%`;
      curlFoldRef.current.style.transform = `translateX(-50%) translateZ(0)`;
    }
  }, [getPageHtml, currentPage]);

  // Animate Complete Flip (Synchronous DOM swap to eliminate white blink/flash)
  const animateFlipComplete = useCallback((direction) => {
    animatingRef.current = true;
    const startProgress = dragProgressRef.current;
    const startTime = performance.now();
    const duration = 220;

    const step = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      const currentProg = startProgress + (1 - startProgress) * ease;

      if (direction === 'next') {
        renderDragCurlNext(currentProg);
      } else {
        renderDragCurlPrev(currentProg);
      }

      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        animatingRef.current = false;
        // 1. Immediately update pageContentCurrentRef with new page content BEFORE resetting layers
        // This ensures the screen NEVER flashes the old page or a white blank screen!
        if (direction === 'next') {
          const targetPage = Math.min(totalPages, currentPage + 1);
          if (pageContentCurrentRef.current) {
            pageContentCurrentRef.current.innerHTML = getPageHtml(targetPage - 1);
          }
          resetLayers();
          setCurrentPage(targetPage);
        } else {
          const targetPage = Math.max(1, currentPage - 1);
          if (pageContentCurrentRef.current) {
            pageContentCurrentRef.current.innerHTML = getPageHtml(targetPage - 1);
          }
          resetLayers();
          setCurrentPage(targetPage);
        }
      }
    };

    requestAnimationFrame(step);
  }, [renderDragCurlNext, renderDragCurlPrev, totalPages, currentPage, getPageHtml]);

  // Animate Snap Back
  const animateFlipCancel = useCallback((direction) => {
    animatingRef.current = true;
    const startProgress = dragProgressRef.current;
    const startTime = performance.now();
    const duration = 180;

    const step = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      const currentProg = startProgress * (1 - ease);

      if (direction === 'next') {
        renderDragCurlNext(currentProg);
      } else {
        renderDragCurlPrev(currentProg);
      }

      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        animatingRef.current = false;
        if (direction === 'prev' && pageContentCurrentRef.current) {
          pageContentCurrentRef.current.innerHTML = getPageHtml(currentPage - 1);
        }
        resetLayers();
      }
    };

    requestAnimationFrame(step);
  }, [renderDragCurlNext, renderDragCurlPrev, getPageHtml, currentPage]);

  const flipToNext = useCallback(() => {
    if (currentPage >= totalPages || animatingRef.current) return;
    dragProgressRef.current = 0.05;
    animateFlipComplete('next');
  }, [currentPage, totalPages, animateFlipComplete]);

  const flipToPrev = useCallback(() => {
    if (currentPage <= 1 || animatingRef.current) return;
    dragProgressRef.current = 0.05;
    animateFlipComplete('prev');
  }, [currentPage, animateFlipComplete]);

  const handleTap = useCallback((clientX) => {
    const width = viewportRef.current?.clientWidth || window.innerWidth;
    const ratio = clientX / width;

    if (ratio < 0.22) {
      flipToPrev();
    } else if (ratio > 0.78) {
      flipToNext();
    } else {
      setControlsVisible(prev => !prev);
    }
  }, [flipToPrev, flipToNext]);

  // Pointer drag gestures
  const handlePointerDown = (e) => {
    if (readingMode !== 'swipe') return;
    if (e.target.closest('.app-header, .app-bottom-bar, .settings-popover, .side-drawer, .icon-btn, .highlight-tooltip')) {
      return;
    }
    if (animatingRef.current) return;

    isDraggingRef.current = true;
    hasMovedRef.current = false;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    dragDirectionRef.current = null;
  };

  const handlePointerMove = (e) => {
    if (readingMode !== 'swipe') return;
    if (!isDraggingRef.current || animatingRef.current) return;

    const deltaX = e.clientX - startXRef.current;
    const deltaY = e.clientY - startYRef.current;

    if (!hasMovedRef.current && (Math.abs(deltaX) > 7 || Math.abs(deltaY) > 7)) {
      hasMovedRef.current = true;
    }

    if (!hasMovedRef.current) return;

    const width = viewportRef.current?.clientWidth || window.innerWidth;

    if (deltaX < 0) {
      if (currentPage >= totalPages) return;
      dragDirectionRef.current = 'next';
      dragProgressRef.current = Math.min(1, Math.max(0, -deltaX / width));
      renderDragCurlNext(dragProgressRef.current);
    } else if (deltaX > 0) {
      if (currentPage <= 1) return;
      dragDirectionRef.current = 'prev';
      dragProgressRef.current = Math.min(1, Math.max(0, deltaX / width));
      renderDragCurlPrev(dragProgressRef.current);
    }
  };

  const handlePointerUp = (e) => {
    if (readingMode !== 'swipe') return;
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;

    if (!hasMovedRef.current) {
      handleTap(startXRef.current);
      return;
    }

    if (!dragDirectionRef.current) {
      resetLayers();
      return;
    }

    const shouldComplete = dragProgressRef.current > 0.16;
    if (shouldComplete) {
      animateFlipComplete(dragDirectionRef.current);
    } else {
      animateFlipCancel(dragDirectionRef.current);
    }
  };

  // Scroll Mode Handler
  const handleScroll = (e) => {
    const el = e.target;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll > 0) {
      const pct = Math.min(100, Math.max(0, Math.round((el.scrollTop / maxScroll) * 100)));
      setScrollPercent(pct);
    }
  };

  const handleScrollPercentChange = (val) => {
    setScrollPercent(val);
    if (scrollViewportRef.current) {
      const maxScroll = scrollViewportRef.current.scrollHeight - scrollViewportRef.current.clientHeight;
      scrollViewportRef.current.scrollTop = (val / 100) * maxScroll;
    }
  };

  // Text Selection / Highlighter Listener
  useEffect(() => {
    const handleMouseUp = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.toString().trim()) {
        setSelectionTooltip(null);
        return;
      }

      const text = sel.toString().trim();
      if (text.length < 3) return;

      try {
        const range = sel.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        if (rect && rect.top > 0) {
          setSelectionTooltip({
            text,
            x: rect.left + rect.width / 2,
            y: Math.max(10, rect.top - 48)
          });
        }
      } catch {}
    };

    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('touchend', handleMouseUp);
    return () => {
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('touchend', handleMouseUp);
    };
  }, []);

  const handleApplyHighlight = (color) => {
    if (!selectionTooltip) return;
    const newHighlight = {
      id: Date.now(),
      text: selectionTooltip.text,
      color,
      page: readingMode === 'swipe' ? currentPage : null,
      timestamp: Date.now()
    };

    const updated = [newHighlight, ...highlights];
    setHighlights(updated);
    try {
      localStorage.setItem(`epata_highlights_${docId}`, JSON.stringify(updated));
    } catch {}

    setSelectionTooltip(null);
    window.getSelection()?.removeAllRanges();
    setResumeToast('🖍️ Highlight saved to Notes!');
    setTimeout(() => setResumeToast(''), 2200);
  };

  // Bookmarks
  const handleAddBookmark = () => {
    const snippet = readingMode === 'scroll' ? `Progress ${scrollPercent}%` : `Page ${currentPage} snippet`;
    const newBookmarks = [...bookmarks, { page: currentPage, snippet }];
    setBookmarks(newBookmarks);
    try {
      localStorage.setItem(`epata_bookmarks_${docId}`, JSON.stringify(newBookmarks));
    } catch {}
    if (chapterInfo) {
      addBookmark(chapterInfo, snippet);
    }
    setBookmarkSaved(true);
    setTimeout(() => setBookmarkSaved(false), 800);
  };

  const handleDeleteBookmark = (idx) => {
    const updated = bookmarks.filter((_, i) => i !== idx);
    setBookmarks(updated);
    try {
      localStorage.setItem(`epata_bookmarks_${docId}`, JSON.stringify(updated));
    } catch {}
  };

  const handleDeleteHighlight = (idx) => {
    const updated = highlights.filter((_, i) => i !== idx);
    setHighlights(updated);
    try {
      localStorage.setItem(`epata_highlights_${docId}`, JSON.stringify(updated));
    } catch {}
  };

  // Text-To-Speech (TTS)
  const toggleTts = () => {
    if (!('speechSynthesis' in window)) {
      alert('Text to speech is not supported in your browser.');
      return;
    }

    if (ttsPlaying) {
      window.speechSynthesis.cancel();
      setTtsPlaying(false);
      setIsTtsActive(false);
      return;
    }

    const textToRead = readingMode === 'scroll' 
      ? (scrollViewportRef.current?.textContent || '')
      : (pages[currentPage - 1] ? document.createElement('div', { innerHTML: pages[currentPage - 1] }).textContent : '');

    if (!textToRead.trim()) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(textToRead.trim().slice(0, 1000));
    utterance.rate = 1.0;
    utterance.onend = () => {
      setTtsPlaying(false);
      setIsTtsActive(false);
    };
    utterance.onerror = () => {
      setTtsPlaying(false);
      setIsTtsActive(false);
    };

    window.speechSynthesis.speak(utterance);
    setTtsPlaying(true);
    setIsTtsActive(true);
  };

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Sync totalMatches and currentMatch with search matches list
  useEffect(() => {
    const total = searchMatchesList.length;
    setTotalMatches(total);
    if (total === 0) {
      setCurrentMatch(0);
    } else if (currentMatch === 0 || currentMatch > total) {
      setCurrentMatch(1);
    }
  }, [searchMatchesList]);

  // When a new search query is entered, auto-jump to the page of the first match
  useEffect(() => {
    if (searchQuery.trim() && searchMatchesList.length > 0) {
      const firstMatch = searchMatchesList[0];
      if (firstMatch && readingMode === 'swipe') {
        setCurrentPage(firstMatch.page);
      }
    }
  }, [searchQuery]);

  // Auto-scroll active match element into center view
  useEffect(() => {
    if (searchQuery.trim() && currentMatch > 0) {
      const timer = setTimeout(() => {
        const el = document.getElementById('search-active-match');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [currentMatch, currentPage, searchQuery, readingMode]);

  // Search Logic Handlers
  const handleSearch = (q) => {
    setSearchQuery(q);
  };

  const handleNextMatch = () => {
    if (searchMatchesList.length === 0) return;
    const nextIdx = currentMatch >= searchMatchesList.length ? 1 : currentMatch + 1;
    setCurrentMatch(nextIdx);
    const match = searchMatchesList[nextIdx - 1];
    if (match && readingMode === 'swipe' && match.page !== currentPage) {
      setCurrentPage(match.page);
    }
  };

  const handlePrevMatch = () => {
    if (searchMatchesList.length === 0) return;
    const prevIdx = currentMatch <= 1 ? searchMatchesList.length : currentMatch - 1;
    setCurrentMatch(prevIdx);
    const match = searchMatchesList[prevIdx - 1];
    if (match && readingMode === 'swipe' && match.page !== currentPage) {
      setCurrentPage(match.page);
    }
  };

  const handleCloseSearch = () => {
    setIsSearchOpen(false);
    setSearchQuery('');
    setCurrentMatch(0);
    setTotalMatches(0);
  };

  // Pre-calculate highlighted HTML for Continuous Scroll Mode
  const highlightedScrollHtml = useMemo(() => {
    const rawHtml = documentData?.html || '';
    if (!searchQuery.trim() || searchMatchesList.length === 0) return rawHtml;
    return highlightTextInHtml(rawHtml, searchQuery, currentMatch, 0);
  }, [documentData, searchQuery, currentMatch, searchMatchesList]);

  const fontClass = fontFamily === 'serif' ? 'font-serif' : (fontFamily === 'display' ? 'font-display' : 'font-sans');
  const lineSpacingStyle = lineHeight === 'compact' ? 1.48 : (lineHeight === 'relaxed' ? 2.05 : 1.75);

  return (
    <div className="reader-screen" data-theme={theme}>
      {/* Auto-Resume & Highlight Toast */}
      {resumeToast && (
        <div className="toast-resume-notification">
          {resumeToast}
        </div>
      )}

      {/* Floating Highlight Toolbar */}
      {selectionTooltip && (
        <div 
          className="highlight-floating-bar"
          style={{ left: `${selectionTooltip.x}px`, top: `${selectionTooltip.y}px` }}
        >
          <button 
            className="btn-color-dot" 
            style={{ backgroundColor: '#ffeb3b' }} 
            title="Yellow Highlight"
            onClick={() => handleApplyHighlight('#ffeb3b')} 
          />
          <button 
            className="btn-color-dot" 
            style={{ backgroundColor: '#a8ff78' }} 
            title="Green Highlight"
            onClick={() => handleApplyHighlight('#a8ff78')} 
          />
          <button 
            className="btn-color-dot" 
            style={{ backgroundColor: '#ffb6c1' }} 
            title="Pink Highlight"
            onClick={() => handleApplyHighlight('#ffb6c1')} 
          />
          <button 
            className="btn-color-dot" 
            style={{ backgroundColor: '#90caf9' }} 
            title="Blue Highlight"
            onClick={() => handleApplyHighlight('#90caf9')} 
          />
        </div>
      )}

      {/* Top Header Overlay */}
      <TopHeader
        visible={controlsVisible}
        title={chapterInfo?.title || documentData?.name || ''}
        language={chapterInfo?.language || ''}
        theme={theme}
        onThemeChange={setTheme}
        fontFamily={fontFamily}
        onFontFamilyChange={setFontFamily}
        fontSize={fontSize}
        onFontSizeChange={setFontSize}
        lineHeight={lineHeight}
        onLineHeightChange={setLineHeight}
        pageWidth={pageWidth}
        onPageWidthChange={setPageWidth}
        readingMode={readingMode}
        onReadingModeChange={setReadingMode}
        onClose={onClose}
        onToggleSearch={() => setIsSearchOpen(!isSearchOpen)}
        onAddBookmark={handleAddBookmark}
        onToggleTts={toggleTts}
        isTtsActive={isTtsActive}
        bookmarkSaved={bookmarkSaved}
        onToggleNotes={() => setIsNotesOpen(prev => !prev)}
        isCompleted={isCompleted}
        onToggleCompleted={handleToggleCompleted}
      />

      {/* In-page Search Bar */}
      <SearchBar
        isOpen={isSearchOpen}
        onClose={handleCloseSearch}
        onSearch={handleSearch}
        currentMatch={currentMatch}
        totalMatches={totalMatches}
        onNext={handleNextMatch}
        onPrev={handlePrevMatch}
      />

      {/* Personal Quick Notes Modal */}
      <QuickNotesModal
        isOpen={isNotesOpen}
        onClose={() => setIsNotesOpen(false)}
        chapterInfo={chapterInfo}
      />

      {/* MODE 1: Continuous Vertical Scroll Mode */}
      {readingMode === 'scroll' ? (
        <main
          ref={scrollViewportRef}
          className="scroll-viewport"
          onScroll={handleScroll}
          onClick={() => setControlsVisible(prev => !prev)}
        >
          <div className={`book-wrapper width-${pageWidth}`} style={{ fontFamily: `var(--font-${fontFamily}, var(--font-sans))`, minHeight: '100%' }}>
            <div 
              className={`doc-content ${fontClass}`} 
              style={{ fontFamily: `var(--font-${fontFamily}, var(--font-sans))`, fontSize: `${fontSize}px`, lineHeight: lineSpacingStyle, padding: '1rem 0 3rem 0' }}
              dangerouslySetInnerHTML={{ __html: highlightedScrollHtml }}
            />
            <footer className="immersive-footer" style={{ pointerEvents: 'none', margin: '2rem 0 1rem 0' }}>
              <span>Continuous Scroll Mode</span>
              <span>{scrollPercent}% read</span>
            </footer>
          </div>
        </main>
      ) : (
        /* MODE 2: Swipe 3D Paginated Mode */
        <main
          ref={viewportRef}
          className="reader-viewport"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: 'none', cursor: 'grab' }}
        >
          <div className={`book-wrapper width-${pageWidth}`} style={{ fontFamily: `var(--font-${fontFamily}, var(--font-sans))` }}>
            <div className="page-container">
              <div ref={pageLayerUnderRef} className="page-layer page-layer-under">
                <div ref={pageContentUnderRef} className={`page-body doc-content ${fontClass}`} style={{ fontFamily: `var(--font-${fontFamily}, var(--font-sans))`, fontSize: `${fontSize}px`, lineHeight: lineSpacingStyle }} />
              </div>

              <div ref={pageLayerCurrentRef} className="page-layer page-layer-current">
                <div ref={pageContentCurrentRef} className={`page-body doc-content ${fontClass}`} style={{ fontFamily: `var(--font-${fontFamily}, var(--font-sans))`, fontSize: `${fontSize}px`, lineHeight: lineSpacingStyle }} />
                <div ref={curlFoldRef} className="page-curl-fold">
                  <div className="curl-highlight" />
                </div>
              </div>
            </div>

            <footer className="immersive-footer" style={{ pointerEvents: 'none' }}>
              <span>{Math.max(0, totalPages - currentPage)} pages left in chapter</span>
              <span>{Math.round((currentPage / totalPages) * 100)}%</span>
            </footer>
          </div>
        </main>
      )}

      {/* Unified Bottom Bar */}
      <UnifiedBottomBar
        visible={controlsVisible}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={(p) => setCurrentPage(p)}
        readingMode={readingMode}
        scrollPercent={scrollPercent}
        onScrollPercentChange={handleScrollPercentChange}
        onToggleToc={() => setIsTocOpen(true)}
        prevChapter={prevChapter}
        nextChapter={nextChapter}
        onNavigateChapter={onNavigateChapter}
      />

      {/* TOC & Bookmarks & Highlights Side Drawer */}
      <TocDrawer
        isOpen={isTocOpen}
        onClose={() => setIsTocOpen(false)}
        headings={headings}
        onNavigateHeading={() => {}}
        bookmarks={bookmarks}
        onNavigateBookmark={(p) => {
          if (readingMode === 'swipe') {
            setCurrentPage(p);
          }
        }}
        onDeleteBookmark={handleDeleteBookmark}
        highlights={highlights}
        onDeleteHighlight={handleDeleteHighlight}
        onNavigateHighlight={(h) => {
          if (readingMode === 'swipe' && h.page) {
            setCurrentPage(h.page);
          }
        }}
      />
    </div>
  );
}
