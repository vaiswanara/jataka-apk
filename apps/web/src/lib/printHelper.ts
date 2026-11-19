// ---------------------------------------------------------------------------
// e-Jataka 1.0 - Cross-Platform Report Printing & AirPrint Helper
// Resolves iOS Safari / WebKit and iOS Standalone PWA printing limitations.
// ---------------------------------------------------------------------------

/**
 * Checks if current device is running Apple iOS (iPhone, iPad, iPod)
 * or iPadOS (which identifies as MacIntel with touch points).
 */
export function isAppleIOS(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/**
 * Prints or exports the A4 report document with 100% iOS iPhone / Safari compatibility.
 * 
 * Why this is needed on iOS:
 * 1. Inside iOS Safari, calling window.print() on a fixed-position modal overlay
 *    or element with overflow frequently renders 0 pages or a blank page.
 * 2. In iOS Standalone PWA mode (Add to Home Screen), WebKit silently ignores
 *    window.print() altogether.
 * 3. By generating a clean, self-contained printable document and opening it in a
 *    clean window/tab, iOS Safari directly invokes AirPrint and native PDF export.
 */
export function printReportDocument(
  container: HTMLElement | null,
  reportTitle: string = "e-Jataka Report"
): void {
  if (typeof window === "undefined") return;

  const isIOS = isAppleIOS();

  if (isIOS && container) {
    try {
      // Collect all active styles and font links
      const styleNodes = Array.from(
        document.querySelectorAll('style, link[rel="stylesheet"]')
      )
        .map((node) => node.outerHTML)
        .join("\n");

      const docContent = container.innerHTML;

      const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
  <title>${reportTitle}</title>
  ${styleNodes}
  <style>
    html, body {
      background: #ffffff !important;
      color: #000000 !important;
      margin: 0 !important;
      padding: 0 !important;
      width: 100% !important;
      height: auto !important;
      overflow: visible !important;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Nirmala UI", "Noto Sans Telugu", "Noto Sans Kannada", sans-serif;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .ios-print-banner {
      position: sticky;
      top: 0;
      z-index: 999999;
      background: #0f172a;
      color: #ffffff;
      padding: 12px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35);
      border-bottom: 2px solid #2563eb;
    }
    .ios-print-title {
      font-weight: 700;
      font-size: 14px;
      color: #ffffff;
      margin: 0 0 2px 0;
    }
    .ios-print-hint {
      font-size: 11px;
      color: #94a3b8;
      margin: 0;
    }
    .ios-print-btn {
      background: #2563eb;
      color: #ffffff;
      border: none;
      padding: 8px 18px;
      border-radius: 8px;
      font-weight: 700;
      font-size: 13.5px;
      cursor: pointer;
      white-space: nowrap;
      box-shadow: 0 2px 8px rgba(37, 99, 235, 0.4);
    }
    .print-doc-container {
      width: 100% !important;
      max-width: 210mm !important;
      margin: 0 auto !important;
      padding: 10px 0 30px !important;
    }
    .print-page {
      box-shadow: none !important;
      border: 1px solid #e2e8f0 !important;
      margin: 0 auto 20px auto !important;
      width: 100% !important;
      max-width: 210mm !important;
      box-sizing: border-box !important;
      page-break-after: always !important;
      break-after: page !important;
    }
    .print-page:last-child {
      page-break-after: auto !important;
      break-after: auto !important;
      margin-bottom: 0 !important;
    }
    @media print {
      .ios-print-banner {
        display: none !important;
      }
      @page {
        size: A4 portrait;
        margin: 8mm 10mm;
      }
      .print-doc-container {
        padding: 0 !important;
      }
      .print-page {
        border: none !important;
        margin: 0 !important;
      }
    }
  </style>
</head>
<body>
  <div class="ios-print-banner">
    <div>
      <div class="ios-print-title">🖨️ ${reportTitle}</div>
      <p class="ios-print-hint">Tap "Print / PDF" or use Safari Share (📤) → Print / Save to Files</p>
    </div>
    <button type="button" class="ios-print-btn" onclick="window.print()">
      🖨️ Print / PDF
    </button>
  </div>
  <div class="print-doc-container">
    ${docContent}
  </div>
  <script>
    // Prompt native AirPrint automatically once rendered
    window.addEventListener('load', function() {
      setTimeout(function() {
        try {
          window.print();
        } catch (e) {}
      }, 350);
    });
  <\/script>
</body>
</html>`;

      const blob = new Blob([fullHtml], { type: "text/html;charset=utf-8" });
      const blobUrl = URL.createObjectURL(blob);
      const printWin = window.open(blobUrl, "_blank");

      if (printWin) {
        return;
      }
    } catch (err) {
      console.warn("iOS Blob print fallback failed, defaulting to native print:", err);
    }
  }

  // Standard printing for Desktop, Android, and non-iOS browsers
  try {
    document.body.classList.add("is-printing-report");
    const cleanup = () => {
      document.body.classList.remove("is-printing-report");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
    setTimeout(() => {
      document.body.classList.remove("is-printing-report");
    }, 2500);
  } catch {
    window.print();
  }
}
