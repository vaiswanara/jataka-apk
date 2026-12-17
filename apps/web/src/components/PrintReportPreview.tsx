import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Download, Printer, Share2, X, ZoomIn, ZoomOut } from "lucide-react";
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
    if (!viewport) return;
    const calculateFit = () => {
      // 794px is standard A4 width at 96 DPI (210mm)
      const targetWidth = 794;
      const availableWidth = viewport.clientWidth - 16;
      if (availableWidth > 0 && availableWidth < targetWidth) {
        setFitScale(availableWidth / targetWidth);
      } else {
        setFitScale(1);
      }
    };
    calculateFit();
    const observer = new ResizeObserver(calculateFit);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  function toggleZoom() {
    setZoomed((previous) => !previous);
    if (viewportRef.current) viewportRef.current.scrollLeft = 0;
  }

  async function runOutput(mode: "print" | "download" | "share") {
    if (!docRef.current || busy) return;
    setBusy(true);
    setError("");
    setStatus(
      mode === "share"
        ? "Preparing PDF to share…"
        : mode === "download"
          ? "Preparing image PDF…"
          : "Preparing print preview…"
    );
    try {
      let resultStatus: string | void = undefined;
      if (mode === "download") {
        resultStatus = await exportReportToPdf(docRef.current, fileName, title, setStatus);
      } else if (mode === "share") {
        resultStatus = await exportReportToPdf(docRef.current, fileName, title, setStatus, { share: true });
      } else {
        await triggerNativePrint(docRef.current, fileName, title, setStatus);
      }
      if (resultStatus) {
        setStatus(resultStatus);
        setTimeout(() => {
          setStatus((current) => (current === resultStatus ? "" : current));
        }, 5000);
      } else {
        setStatus("");
      }
    } catch (err) {
      setStatus("");
      const detail = err instanceof Error && err.message ? ` (${err.message})` : "";
      setError(
        (mode === "share"
          ? "Could not share the PDF."
          : mode === "download"
            ? "Could not download the image PDF. Try Print / Share."
            : "Could not open the print preview. Try downloading or sharing the PDF.") + detail
      );
    } finally {
      setBusy(false);
    }
  }

  const isMobile = fitScale < 0.95;
  const fit = Math.min(fitScale, 1);
  const scale = zoomed ? (isMobile ? 1 : 1.25) : fit;
  const zoomLabel = zoomed ? "Fit page to width" : "Zoom in on report";
  const ZoomIcon = zoomed ? ZoomOut : ZoomIn;

  return createPortal(
    <div className="print-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="print-modal-toolbar" onClick={(event) => event.stopPropagation()}>
        <div className="print-toolbar-single-row">
          <div className="print-lang-group" role="group" aria-label={languageLabel}>
            {LANGUAGES.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className={`print-lang-btn ${language === value ? "active" : ""}`}
                lang={value}
                aria-pressed={language === value}
                disabled={busy}
                onClick={() => onLanguageChange(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="print-toolbar-actions">
            <button
              type="button"
              className="print-action print-action-primary"
              aria-label="Print"
              title="Print"
              disabled={busy}
              onClick={() => void runOutput("print")}
            >
              <Printer size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="print-action"
              aria-label="Download PDF"
              title="Download PDF"
              disabled={busy}
              onClick={() => void runOutput("download")}
            >
              <Download size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="print-action"
              aria-label="Share PDF"
              title="Share PDF"
              disabled={busy}
              onClick={() => void runOutput("share")}
            >
              <Share2 size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="print-action"
              aria-label={zoomLabel}
              title={zoomLabel}
              aria-pressed={zoomed}
              onClick={toggleZoom}
            >
              <ZoomIcon size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="print-action print-action-close"
              aria-label="Close preview"
              title="Close preview"
              onClick={onClose}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
        {status && <p className="print-toolbar-status" role="status">{status}</p>}
        {error && <p className="print-toolbar-status" role="alert">{error}</p>}
      </div>
      <div ref={viewportRef} className="print-preview-viewport" style={{ "--print-preview-scale": scale } as CSSProperties} onClick={(event) => event.stopPropagation()}>
        <div ref={docRef} className="print-doc-container" onDoubleClick={toggleZoom}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}
