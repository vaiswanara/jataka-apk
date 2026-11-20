import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  X, Download, ExternalLink, FileText, Maximize2, Minimize2, 
  ZoomIn, ZoomOut, RotateCcw, ChevronLeft, ChevronRight, AlertCircle 
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';

// Configure Mozilla PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version || '3.11.174'}/pdf.worker.min.js`;

export function PdfViewerModal({ isOpen, chapter, onClose }) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [error, setError] = useState('');
  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [fitMode, setFitMode] = useState('width'); // 'width' or 'custom'

  const containerRef = useRef(null);
  const canvasRefs = useRef({});

  const pdfUrl = chapter?.pdf_url || (chapter?.docx_url?.toLowerCase().endsWith('.pdf') ? chapter.docx_url : '') || chapter?.url || '';
  const title = chapter?.title || chapter?.chapter || '';

  // Google Drive File ID extraction
  const embedFallbackUrl = useMemo(() => {
    if (!pdfUrl) return '';
    const trimmed = pdfUrl.trim();
    const gdMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (gdMatch && gdMatch[1]) {
      return `https://drive.google.com/file/d/${gdMatch[1]}/preview`;
    }
    if (trimmed.includes('#')) return trimmed;
    return `${trimmed}#toolbar=1&navpanes=0&scrollbar=1`;
  }, [pdfUrl]);

  // Load PDF Document via PDF.js Canvas Engine
  useEffect(() => {
    if (!isOpen || !pdfUrl) {
      setPdfDoc(null);
      setNumPages(0);
      setCurrentPage(1);
      setError('');
      return;
    }

    setLoading(true);
    setLoadingProgress(10);
    setError('');
    document.body.classList.add('pdf-modal-open');
    document.body.style.overflow = 'hidden';

    let isCancelled = false;
    let loadingTask = null;

    const loadPdf = async () => {
      try {
        // If it's a Google drive link without direct cors, flag for embed fallback
        if (pdfUrl.includes('drive.google.com')) {
          setError('google_drive');
          setLoading(false);
          return;
        }

        loadingTask = pdfjsLib.getDocument({
          url: pdfUrl,
          cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/cmaps/',
          cMapPacked: true,
        });

        loadingTask.onProgress = (progress) => {
          if (progress.total > 0) {
            const percent = Math.round((progress.loaded / progress.total) * 100);
            setLoadingProgress(percent);
          }
        };

        const doc = await loadingTask.promise;
        if (isCancelled) return;

        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setLoading(false);
        setLoadingProgress(100);
      } catch (err) {
        if (isCancelled) return;
        console.warn('PDF.js canvas load error, falling back to iframe viewer:', err);
        setError(err.message || 'Failed to render PDF in canvas mode.');
        setLoading(false);
      }
    };

    loadPdf();

    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);

    return () => {
      isCancelled = true;
      if (loadingTask && typeof loadingTask.destroy === 'function') {
        loadingTask.destroy();
      }
      document.body.classList.remove('pdf-modal-open');
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, pdfUrl, onClose]);

  // Render a specific page onto Canvas
  const renderPage = useCallback(async (pageNum, canvas) => {
    if (!pdfDoc || !canvas) return;

    try {
      const page = await pdfDoc.getPage(pageNum);
      const containerWidth = containerRef.current ? containerRef.current.clientWidth - 32 : 360;
      
      const unscaledViewport = page.getViewport({ scale: 1 });
      let calculatedScale = scale;

      if (fitMode === 'width') {
        calculatedScale = Math.min(2.5, Math.max(0.6, (containerWidth / unscaledViewport.width) * scale));
      }

      // Output resolution multiplier for Retina / iOS High-DPI screens
      const outputScale = window.devicePixelRatio || 1;
      const viewport = page.getViewport({ scale: calculatedScale });

      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      const ctx = canvas.getContext('2d');
      const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;

      const renderContext = {
        canvasContext: ctx,
        transform: transform,
        viewport: viewport
      };

      await page.render(renderContext).promise;
    } catch (err) {
      console.warn(`Render error page ${pageNum}:`, err);
    }
  }, [pdfDoc, scale, fitMode]);

  // Re-render visible pages on scale or fit change
  useEffect(() => {
    if (!pdfDoc) return;
    for (let i = 1; i <= numPages; i++) {
      const canvas = canvasRefs.current[i];
      if (canvas) {
        renderPage(i, canvas);
      }
    }
  }, [pdfDoc, numPages, renderPage]);

  // Track page on scroll
  const handleScroll = (e) => {
    const container = e.target;
    const scrollTop = container.scrollTop;
    const pageElements = Object.entries(canvasRefs.current);

    for (let i = 0; i < pageElements.length; i++) {
      const [pNum, canvas] = pageElements[i];
      if (canvas) {
        const top = canvas.offsetTop;
        const height = canvas.clientHeight;
        if (scrollTop >= top - 100 && scrollTop < top + height) {
          setCurrentPage(Number(pNum));
          break;
        }
      }
    }
  };

  const handleZoomIn = () => {
    setFitMode('custom');
    setScale(prev => Math.min(prev + 0.2, 3.0));
  };

  const handleZoomOut = () => {
    setFitMode('custom');
    setScale(prev => Math.max(prev - 0.2, 0.5));
  };

  const handleResetZoom = () => {
    setFitMode('width');
    setScale(1.0);
  };

  const scrollToPage = (pageNum) => {
    const canvas = canvasRefs.current[pageNum];
    if (canvas && containerRef.current) {
      containerRef.current.scrollTo({
        top: canvas.offsetTop - 10,
        behavior: 'smooth'
      });
      setCurrentPage(pageNum);
    }
  };

  if (!isOpen || !chapter) return null;

  return (
    <div className={`pdf-modal-overlay ${isFullscreen ? 'fullscreen-mode' : ''}`} onClick={onClose}>
      <div 
        className={`pdf-modal-container ${isFullscreen ? 'fullscreen' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Toolbar */}
        <div className="pdf-modal-header">
          <div className="pdf-modal-title-group">
            <div className="pdf-icon-badge">
              <FileText size={18} color="#d93025" />
            </div>
            <div className="pdf-modal-titles">
              <h3 className="pdf-modal-title">
                <span className="pdf-chapter-id">{chapter.chapter}</span>
                {chapter.title ? ` • ${chapter.title}` : ''}
              </h3>
              <p className="pdf-modal-subtitle">
                {[chapter.language, chapter.subject, chapter.batch ? `Batch ${chapter.batch}` : ''].filter(Boolean).join(' • ')}
              </p>
            </div>
          </div>

          <div className="pdf-modal-actions">
            {/* Zoom Controls (Active in Canvas Mode) */}
            {!error && pdfDoc && (
              <div className="pdf-zoom-group">
                <button
                  type="button"
                  className="pdf-action-btn icon-only"
                  onClick={handleZoomOut}
                  title="Zoom Out (-)"
                  aria-label="Zoom Out"
                >
                  <ZoomOut size={16} />
                </button>
                <button
                  type="button"
                  className="pdf-action-btn icon-only"
                  onClick={handleResetZoom}
                  title="Fit to Width / Reset Zoom"
                  aria-label="Fit to Width"
                >
                  <RotateCcw size={15} />
                </button>
                <button
                  type="button"
                  className="pdf-action-btn icon-only"
                  onClick={handleZoomIn}
                  title="Zoom In (+)"
                  aria-label="Zoom In"
                >
                  <ZoomIn size={16} />
                </button>
              </div>
            )}

            <a 
              href={pdfUrl} 
              download={`${chapter.chapter}_notes.pdf`}
              className="pdf-action-btn"
              title="Download PDF file"
              target="_blank" 
              rel="noopener noreferrer"
            >
              <Download size={16} />
              <span className="btn-label-desktop">Download</span>
            </a>

            <a 
              href={pdfUrl} 
              target="_blank" 
              rel="noopener noreferrer" 
              className="pdf-action-btn"
              title="Open directly in browser (iOS native viewer)"
            >
              <ExternalLink size={16} />
              <span className="btn-label-desktop">Open Tab</span>
            </a>

            <button 
              type="button" 
              className="pdf-action-btn icon-only"
              onClick={() => setIsFullscreen(!isFullscreen)}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>

            <button 
              type="button" 
              className="pdf-action-btn close-btn" 
              onClick={onClose}
              title="Close PDF Reader"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Page Position Navigator Floating Badge (Mobile & Desktop) */}
        {numPages > 1 && !error && (
          <div className="pdf-page-indicator-bar">
            <button 
              type="button" 
              className="btn-page-nav"
              disabled={currentPage <= 1}
              onClick={() => scrollToPage(Math.max(1, currentPage - 1))}
              title="Previous Page"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="page-indicator-text">
              Page {currentPage} of {numPages}
            </span>
            <button 
              type="button" 
              className="btn-page-nav"
              disabled={currentPage >= numPages}
              onClick={() => scrollToPage(Math.min(numPages, currentPage + 1))}
              title="Next Page"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        {/* Main PDF Body Viewport */}
        <div 
          className="pdf-modal-body" 
          ref={containerRef}
          onScroll={handleScroll}
          style={{
            position: 'relative',
            flex: 1,
            width: '100%',
            height: '100%',
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            background: 'var(--bg-app)',
            padding: '1rem 0.5rem 2rem'
          }}
        >
          {/* Loading Spinner */}
          {loading && (
            <div className="pdf-loading-overlay">
              <div className="spinner" style={{ width: 38, height: 38, marginBottom: '0.85rem' }}></div>
              <p style={{ color: 'var(--text-primary)', fontWeight: 600, fontSize: '0.92rem', margin: 0 }}>
                Rendering PDF Document... {loadingProgress > 0 ? `${loadingProgress}%` : ''}
              </p>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', marginTop: '0.3rem' }}>
                Optimized for Mobile & Retina Screens
              </p>
            </div>
          )}

          {/* MODE 1: Native HTML5 Canvas Multi-Page Responsive Rendering */}
          {!error && pdfDoc && (
            <div className="pdf-canvas-pages-container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.25rem', width: '100%' }}>
              {Array.from({ length: numPages }, (_, index) => {
                const pageNum = index + 1;
                return (
                  <div 
                    key={pageNum} 
                    className="pdf-page-card"
                    style={{
                      position: 'relative',
                      background: '#ffffff',
                      borderRadius: '8px',
                      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.14)',
                      overflow: 'hidden',
                      display: 'flex',
                      justifyContent: 'center'
                    }}
                  >
                    <canvas
                      ref={(el) => { canvasRefs.current[pageNum] = el; }}
                      className="pdf-page-canvas"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* MODE 2: Fallback Iframe / Google Drive / Direct Open */}
          {error && (
            <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
              {embedFallbackUrl && !error.includes('google_drive') ? (
                <iframe
                  src={embedFallbackUrl}
                  title={title}
                  className="pdf-iframe"
                  style={{ width: '100%', height: '100%', border: 'none' }}
                />
              ) : (
                <div className="pdf-fallback-box" style={{ padding: '2rem 1.5rem', textAlign: 'center', margin: 'auto', maxWidth: 460 }}>
                  <div style={{ width: 54, height: 54, borderRadius: '50%', background: 'rgba(217, 48, 37, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem' }}>
                    <FileText size={28} color="#d93025" />
                  </div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>
                    Open PDF in Native Reader
                  </h3>
                  <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: '1.5', marginBottom: '1.5rem' }}>
                    For the best full-screen pinch-to-zoom experience on iOS Safari, open this PDF in a separate tab:
                  </p>
                  <a
                    href={pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.5rem', textDecoration: 'none', borderRadius: '12px' }}
                  >
                    <span>Open PDF Document</span>
                    <ExternalLink size={16} />
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
