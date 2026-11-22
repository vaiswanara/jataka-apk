import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Download, Printer, X, ZoomIn, ZoomOut } from "lucide-react";
import { exportReportToPdf, triggerNativePrint } from "../lib/printHelper";
import type { PrintLanguage } from "../locales";

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "te", label: "తెలుగు" },
  { value: "kn", label: "ಕನ್ನಡ" },
] as const;

interface PrintReportPreviewProps {
  title: string;
  languageLabel: string;
  language: PrintLanguage;
  onLanguageChange: (language: PrintLanguage) => void;
  onClose: () => void;
  fileName: string;
  children: ReactNode;
}

export default function PrintReportPreview({ title, languageLabel, language, onLanguageChange, onClose, fileName, children }: PrintReportPreviewProps) {
  const titleId = useId();
  const viewportRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const viewport = viewportRef.current;
    const report = docRef.current;
    if (!viewport || !report) return;
    const fit = () => setFitScale(Math.min(1, viewport.clientWidth / report.offsetWidth));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  function toggleZoom() {
    setZoomed((previous) => !previous);
    if (viewportRef.current) viewportRef.current.scrollLeft = 0;
  }

  async function runOutput(image: boolean) {
    if (!docRef.current || busy) return;
    setBusy(true);
    setError("");
    setStatus(image ? "Preparing image PDF…" : "Preparing print preview…");
    try {
      if (image) await exportReportToPdf(docRef.current, fileName, title, setStatus);
      else await triggerNativePrint(docRef.current);
    } catch {
      setError(image ? "Could not download the image PDF. Try Print / PDF." : "Could not open the print preview. Try downloading the image PDF.");
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  const fit = Math.min(fitScale, 1);
  const scale = zoomed ? Math.max(1, fit * 1.25) : fit;
  const zoomLabel = zoomed ? "Fit page to width" : "Zoom in on report";
  const ZoomIcon = zoomed ? ZoomOut : ZoomIn;

  return createPortal(
    <div className="print-modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="print-modal-toolbar" onClick={(event) => event.stopPropagation()}>
        <h2 className="print-toolbar-title" id={titleId}>{title}</h2>
        <div className="print-toolbar-actions">
          <div className="print-lang-group" role="group" aria-label={languageLabel}>
            {LANGUAGES.map(({ value, label }) => (
              <button key={value} type="button" className="print-lang-btn" lang={value} aria-pressed={language === value}
                disabled={busy} onClick={() => onLanguageChange(value)}>
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="print-action" aria-label={zoomLabel} title={zoomLabel} aria-pressed={zoomed} onClick={toggleZoom}>
            <ZoomIcon size={17} aria-hidden="true" />
          </button>
          <button type="button" className="print-action print-action-primary" aria-label="Print or Save as PDF" title="Print or choose Save as PDF for selectable text" disabled={busy} onClick={() => void runOutput(false)}>
            <Printer size={17} aria-hidden="true" /><span>Print / PDF</span>
          </button>
          <button type="button" className="print-action" aria-label="Download image PDF" title="Download image PDF" disabled={busy} onClick={() => void runOutput(true)}>
            <Download size={17} aria-hidden="true" />
          </button>
          <button type="button" className="print-action" aria-label="Close preview" title="Close preview" onClick={onClose}>
            <X size={17} aria-hidden="true" />
          </button>
        </div>
        {status && <p className="print-toolbar-status" role="status">{status}</p>}
        {error && <p className="print-toolbar-status" role="alert">{error}</p>}
      </div>
      <div ref={viewportRef} className="print-preview-viewport" style={{ "--print-preview-scale": scale } as CSSProperties} onClick={(event) => event.stopPropagation()}>
        <div ref={docRef} className="print-doc-container">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
