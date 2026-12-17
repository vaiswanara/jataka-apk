// ---------------------------------------------------------------------------
// e-Jataka 1.0 - Professional A4 PDF Generator & Printing Service
// Implements client-side high-resolution PDF generation via html2canvas & jsPDF
// with native mobile iOS Share Sheet & AirPrint support.
// ---------------------------------------------------------------------------

import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

declare global {
  interface Window {
    html2canvas?: (element: HTMLElement, options?: unknown) => Promise<HTMLCanvasElement>;
    jspdf?: {
      jsPDF: new (options?: unknown) => any;
    };
  }
}

/**
 * Ensures html2canvas and jsPDF libraries are loaded in window scope.
 */
export async function ensurePdfLibraries(): Promise<void> {
  if (typeof window === "undefined") return;

  if (!window.html2canvas) {
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "./html2canvas.min.js";
      s.onload = () => resolve();
      s.onerror = () => {
        const cdn = document.createElement("script");
        cdn.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
        cdn.onload = () => resolve();
        cdn.onerror = reject;
        document.head.appendChild(cdn);
      };
      document.head.appendChild(s);
    });
  }

  if (!window.jspdf?.jsPDF) {
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "./jspdf.umd.min.js";
      s.onload = () => resolve();
      s.onerror = () => {
        const cdn = document.createElement("script");
        cdn.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
        cdn.onload = () => resolve();
        cdn.onerror = reject;
        document.head.appendChild(cdn);
      };
      document.head.appendChild(s);
    });
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("Failed to encode PDF."));
    reader.readAsDataURL(blob);
  });
}

/**
 * Generates an authentic A4 PDF from the rendered report pages
 * using a high-fidelity desktop A4 sandbox (794px x 1122px at 2x Retina scale),
 * completely immune to mobile screen squishing or viewport media queries,
 * and directly downloads or shares the PDF file.
 */
export async function exportReportToPdf(
  container: HTMLElement | null,
  fileName: string = "eJataka_Report.pdf",
  reportTitle: string = "e-Jataka Report",
  onProgress?: (status: string) => void,
  options?: { share?: boolean }
): Promise<string | void> {
  if (!container || typeof window === "undefined") return;

  let sandbox: HTMLElement | null = null;
  const originalScrollX = window.scrollX;
  const originalScrollY = window.scrollY;

  try {
    onProgress?.("Loading PDF engine…");
    await ensurePdfLibraries();

    if (!window.html2canvas || !window.jspdf?.jsPDF) {
      throw new Error("PDF libraries could not be loaded.");
    }

    const pages = Array.from(container.querySelectorAll(".print-page")) as HTMLElement[];
    if (pages.length === 0) {
      throw new Error("No report pages found to export.");
    }

    // Scroll to top to ensure clean canvas sampling
    window.scrollTo(0, 0);

    // Create an isolated fixed-A4 sandbox (794px width = standard A4 at 96 DPI)
    sandbox = document.createElement("div");
    sandbox.id = "pdf-export-sandbox";

    // Clone the entire container into the sandbox
    const clonedContainer = container.cloneNode(true) as HTMLElement;
    sandbox.appendChild(clonedContainer);
    document.body.appendChild(sandbox);
    await document.fonts.ready;

    // Enforce exact A4 dimensions and flex layout on each page inside sandbox
    const sandboxPages = Array.from(sandbox.querySelectorAll(".print-page")) as HTMLElement[];

    // Allow browser layout engine 250ms to reflow fonts and charts at 794px
    await new Promise((resolve) => setTimeout(resolve, 250));

    const pdf = new window.jspdf.jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });
    pdf.setProperties({ title: reportTitle });

    for (let i = 0; i < sandboxPages.length; i++) {
      onProgress?.(`Rendering Page ${i + 1} of ${sandboxPages.length}…`);

      const canvas = await window.html2canvas(sandboxPages[i], {
        scale: Capacitor.isNativePlatform() ? 1.5 : 2, // Faster crisp A4 on mobile WebView, 2x Retina on desktop
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        windowWidth: 794,
        width: 794,
        height: 1122,
        scrollX: 0,
        scrollY: 0,
      });

      if (i > 0) {
        pdf.addPage("a4", "portrait");
      }

      const imgData = canvas.toDataURL("image/jpeg", 0.98);
      pdf.addImage(imgData, "JPEG", 0, 0, 210, 297);
    }

    onProgress?.(options?.share ? "Preparing to share PDF…" : "Saving PDF…");
    const safeName = fileName.replace(/[\\/:*?"<>|\p{Cc}]/gu, "_");
    const cleanFileName = safeName.endsWith(".pdf") ? safeName : `${safeName}.pdf`;
    const pdfBlob = pdf.output("blob") as Blob;

    if (Capacitor.isNativePlatform()) {
      const base64Data = await blobToBase64(pdfBlob);
      if (!options?.share) {
        try {
          await Filesystem.writeFile({
            path: cleanFileName,
            data: base64Data,
            directory: Directory.Documents,
            recursive: true,
          });
          return `Saved to Documents/${cleanFileName}`;
        } catch {
          // Android Scoped Storage / missing legacy storage permission: fall back to Share sheet
        }
      }

      await Filesystem.writeFile({
        path: cleanFileName,
        data: base64Data,
        directory: Directory.Cache,
        recursive: true,
      });
      const { uri } = await Filesystem.getUri({
        path: cleanFileName,
        directory: Directory.Cache,
      });
      await Share.share({
        title: reportTitle,
        text: cleanFileName,
        url: uri,
        dialogTitle: options?.share ? "Share PDF" : "Save or Share PDF",
      });
      return;
    }

    // Detect iOS (iPhone / iPad / iPod)
    const isIOS =
      typeof navigator !== "undefined" &&
      (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

    const file = new File([pdfBlob], cleanFileName, { type: "application/pdf" });

    // Use Web Share API with the File object on iOS or when Share is requested on supported browsers
    if (
      (isIOS || options?.share) &&
      typeof navigator !== "undefined" &&
      navigator.canShare &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({
          files: [file],
          title: cleanFileName,
        });
        return;
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === "AbortError") {
          return;
        }
      }
    }

    // Direct anchor download for Desktop and mobile browsers (never uses window.open)
    const blobUrl = URL.createObjectURL(pdfBlob);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = cleanFileName;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      if (link.parentNode) {
        link.parentNode.removeChild(link);
      }
      URL.revokeObjectURL(blobUrl);
    }, 2500);
    return `Downloaded ${cleanFileName}`;
  } catch (error) {
    console.error("PDF Export Error:", error);
    throw error;
  } finally {
    if (sandbox && sandbox.parentNode) {
      sandbox.parentNode.removeChild(sandbox);
    }
    window.scrollTo(originalScrollX, originalScrollY);
  }
}

/**
 * Cleanly triggers native system printing (Direct Print),
 * or opens the Android share/print sheet on Capacitor native platforms.
 */
export async function triggerNativePrint(
  report: HTMLElement,
  fileName: string = "eJataka_Report.pdf",
  reportTitle: string = "e-Jataka Report",
  onProgress?: (status: string) => void
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await exportReportToPdf(report, fileName, reportTitle, onProgress, { share: true });
    return;
  }
  await document.fonts.ready;
  if (report.isConnected) window.print();
}
