// ---------------------------------------------------------------------------
// e-Jataka 1.0 - Professional A4 PDF Generator & Printing Service
// Implements client-side high-resolution PDF generation via html2canvas & jsPDF
// with native mobile iOS Share Sheet & AirPrint support.
// ---------------------------------------------------------------------------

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

/**
 * Generates an authentic A4 PDF from the rendered report pages,
 * and triggers native iOS Share Sheet / AirPrint or download.
 */
export async function exportReportToPdf(
  container: HTMLElement | null,
  fileName: string = "eJataka_Report.pdf",
  reportTitle: string = "e-Jataka Report",
  onProgress?: (status: string) => void
): Promise<void> {
  if (!container || typeof window === "undefined") return;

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

    const pdf = new window.jspdf.jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });

    for (let i = 0; i < pages.length; i++) {
      onProgress?.(`Rendering Page ${i + 1} of ${pages.length}…`);

      const canvas = await window.html2canvas(pages[i], {
        scale: 2, // 2x Retina scale for razor-sharp text, Kundali lines, and charts
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
      });

      if (i > 0) {
        pdf.addPage("a4", "portrait");
      }

      const imgData = canvas.toDataURL("image/jpeg", 0.96);
      pdf.addImage(imgData, "JPEG", 0, 0, 210, 297);
    }

    onProgress?.("Preparing PDF document…");
    const cleanFileName = fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`;

    // If mobile / iPhone and Web Share API supports file sharing:
    const pdfBlob = pdf.output("blob") as Blob;
    const file = new File([pdfBlob], cleanFileName, { type: "application/pdf" });

    if (
      typeof navigator !== "undefined" &&
      navigator.canShare &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({
          title: reportTitle,
          text: `${reportTitle} generated via e-Jataka.`,
          files: [file],
        });
        return;
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === "AbortError") {
          return;
        }
      }
    }

    // Direct browser download
    pdf.save(cleanFileName);
  } catch (error) {
    console.error("PDF Export Error:", error);
    throw error;
  }
}

/**
 * Cleanly triggers native system printing (Direct Print).
 */
export function triggerNativePrint(): void {
  if (typeof window === "undefined") return;

  document.body.classList.add("is-printing-report");

  setTimeout(() => {
    try {
      window.print();
    } catch (e) {
      console.warn("Print error:", e);
    } finally {
      setTimeout(() => {
        document.body.classList.remove("is-printing-report");
      }, 1500);
    }
  }, 100);
}
