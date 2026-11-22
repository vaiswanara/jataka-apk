import { useState, useEffect } from 'react';
// @ts-ignore
import { DocxReader } from './reader/DocxReader';
import { docxService, type DocxDocument } from '../services/docxService';
import { AlertCircle, RefreshCw, X } from 'lucide-react';
import '../styles/readerThemes.css';
import '../styles/reader.css';

interface DocxReaderModalProps {
  isOpen: boolean;
  docxUrl: string;
  title: string;
  lesson?: any;
  onClose: () => void;
}

export function DocxReaderModal({ isOpen, docxUrl, title, lesson, onClose }: DocxReaderModalProps) {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [documentData, setDocumentData] = useState<DocxDocument | null>(null);

  useEffect(() => {
    if (!isOpen || !docxUrl) {
      setDocumentData(null);
      setError('');
      setLoading(false);
      return;
    }

    let isCancelled = false;
    setLoading(true);
    setError('');

    const loadDocument = async () => {
      try {
        const doc = await docxService.loadFromUrl(docxUrl, title);
        if (isCancelled) return;
        setDocumentData(doc);
        setLoading(false);
      } catch (err: any) {
        if (isCancelled) return;
        console.warn('DOCX load error:', err);
        setError(err.message || 'Failed to download and parse DOCX file.');
        setLoading(false);
      }
    };

    void loadDocument();

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);

    return () => {
      isCancelled = true;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, docxUrl, title, onClose]);

  if (!isOpen) return null;

  const chapterCode = lesson?.title?.split(':')[0]?.trim() || 'KA01';
  const chapterInfo = {
    chapter: chapterCode,
    title: lesson?.title || title,
    language: lesson?.playlist || 'kannada'
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        background: 'var(--bg-paper, #ffffff)',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden'
      }}
    >
      {/* Loading Overlay */}
      {loading && (
        <div style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--bg-surface, #ffffff)',
          color: 'var(--text-primary, #0f172a)',
          zIndex: 1000
        }}>
          <div style={{
            width: 44,
            height: 44,
            border: '4px solid rgba(26, 115, 232, 0.2)',
            borderTopColor: '#1a73e8',
            borderRadius: '50%',
            animation: 'docxSpin 0.75s linear infinite',
            marginBottom: '1rem'
          }} />
          <h3 style={{ margin: 0, fontWeight: 700, fontSize: '1.1rem' }}>Loading Study Notes...</h3>
          <p style={{ opacity: 0.7, fontSize: '0.85rem', marginTop: '0.4rem' }}>
            Preparing full-screen reading book
          </p>
        </div>
      )}

      {/* Error Fallback */}
      {error && !loading && (
        <div style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--bg-surface, #ffffff)',
          color: 'var(--text-primary, #0f172a)',
          padding: '2rem',
          textAlign: 'center',
          zIndex: 1000
        }}>
          <button
            onClick={onClose}
            style={{
              position: 'absolute',
              top: 18,
              right: 18,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'inherit'
            }}
            title="Close"
          >
            <X size={24} />
          </button>
          <div style={{ color: '#ef4444', marginBottom: '0.75rem' }}>
            <AlertCircle size={40} />
          </div>
          <h3 style={{ margin: 0, fontWeight: 700, fontSize: '1.2rem' }}>Unable to Open Book</h3>
          <p style={{ opacity: 0.75, fontSize: '0.9rem', margin: '0.5rem 0 1.25rem' }}>{error}</p>
          <button
            onClick={() => {
              setLoading(true);
              setError('');
              docxService.loadFromUrl(docxUrl, title)
                .then(doc => {
                  setDocumentData(doc);
                  setLoading(false);
                })
                .catch(err => {
                  setError(err.message || 'Retry failed');
                  setLoading(false);
                });
            }}
            style={{
              background: '#1a73e8',
              color: '#ffffff',
              border: 'none',
              padding: '0.65rem 1.5rem',
              borderRadius: 10,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem'
            }}
          >
            <RefreshCw size={16} />
            <span>Retry Loading</span>
          </button>
          {/^https?:\/\//i.test(docxUrl) && (
            <p><a href={docxUrl} target="_blank" rel="noopener noreferrer">Open original file</a></p>
          )}
        </div>
      )}

      {/* Complete DocxReader with TopHeader, Scrubber, Settings Popover, etc. */}
      {!loading && !error && documentData && (
        <DocxReader
          documentData={documentData}
          chapterInfo={chapterInfo}
          onClose={onClose}
        />
      )}
    </div>
  );
}
