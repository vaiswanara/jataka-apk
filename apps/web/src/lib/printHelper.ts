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

async function deliverPdfOnNative(
  pdfBlob: Blob,
  cleanFileName: string,
  reportTitle: string,
  shareOnly: boolean,
): Promise<string | void> {
  const base64Data = await blobToBase64(pdfBlob);
  if (!shareOnly) {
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
    dialogTitle: shareOnly ? "Share or Print PDF" : "Save or Share PDF",
  });
}

function sanitizePdfFileName(fileName: string): string {
  const safeName = fileName.replace(/[\\/:*?"<>|\p{Cc}]/gu, "_");
  return safeName.endsWith(".pdf") ? safeName : `${safeName}.pdf`;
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
    const cleanFileName = sanitizePdfFileName(fileName);
    const pdfBlob = pdf.output("blob") as Blob;

    if (Capacitor.isNativePlatform()) {
      return await deliverPdfOnNative(pdfBlob, cleanFileName, reportTitle, Boolean(options?.share));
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

/**
 * Triggers `window.print()` on web browsers, or captures the target element into
 * a paginated A4 PDF and opens the native Share/Print sheet on Capacitor Android.
 */
export async function printElementOrExportPdf(
  target?: HTMLElement | string | null,
  fileName: string = "eJataka_Report.pdf",
  reportTitle: string = "e-Jataka Report",
): Promise<void> {
  if (typeof window === "undefined") return;
  if (!Capacitor.isNativePlatform()) {
    window.print();
    return;
  }

  const source =
    typeof target === "string"
      ? document.querySelector<HTMLElement>(target)
      : target;
  const fallback =
    source ??
    document.querySelector<HTMLElement>("main") ??
    document.getElementById("root") ??
    document.body;

  if (!fallback) return;

  let host: HTMLDivElement | null = null;
  try {
    await ensurePdfLibraries();
    if (!window.html2canvas || !window.jspdf?.jsPDF) {
      throw new Error("PDF libraries could not be loaded.");
    }

    host = document.createElement("div");
    host.style.cssText =
      "position:fixed;left:-10000px;top:0;width:794px;background:#ffffff;color:#111827;padding:24px;box-sizing:border-box;z-index:-1;";
    const clone = fallback.cloneNode(true) as HTMLElement;
    clone.style.display = "block";
    clone.style.visibility = "visible";
    clone.style.position = "static";
    clone.style.width = "100%";
    clone.style.maxWidth = "none";
    host.appendChild(clone);
    document.body.appendChild(host);

    await document.fonts.ready;
    await new Promise((resolve) => setTimeout(resolve, 200));

    const canvas = await window.html2canvas(host, {
      scale: 1.5,
      useCORS: true,
      logging: false,
      backgroundColor: "#ffffff",
      windowWidth: 794,
    });

    const pdf = new window.jspdf.jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });
    pdf.setProperties({ title: reportTitle });

    const pageWidthMm = 210;
    const pageHeightMm = 297;
    const imgWidthMm = pageWidthMm;
    const imgHeightMm = (canvas.height * imgWidthMm) / canvas.width;
    const imgData = canvas.toDataURL("image/jpeg", 0.95);

    let heightLeft = imgHeightMm;
    let position = 0;
    pdf.addImage(imgData, "JPEG", 0, position, imgWidthMm, imgHeightMm);
    heightLeft -= pageHeightMm;

    while (heightLeft > 1) {
      position -= pageHeightMm;
      pdf.addPage("a4", "portrait");
      pdf.addImage(imgData, "JPEG", 0, position, imgWidthMm, imgHeightMm);
      heightLeft -= pageHeightMm;
    }

    const pdfBlob = pdf.output("blob") as Blob;
    await deliverPdfOnNative(pdfBlob, sanitizePdfFileName(fileName), reportTitle, true);
  } catch (err) {
    console.error("Native Print/PDF Error:", err);
  } finally {
    if (host && host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }
}
