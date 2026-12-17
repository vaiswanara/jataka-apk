import { renderToStaticMarkup } from "react-dom/server";
import { Capacitor } from "@capacitor/core";
import { printElementOrExportPdf } from "../../lib/printHelper";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkFrontmatter from "remark-frontmatter";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import {
  obsidianSanitizeSchema,
  remarkHardBreaks,
  remarkObsidianHighlight,
  remarkObsidianCallouts,
} from "./markdownExtensions";

function escapeCssString(str: string): string {
  return String(str ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, 80);
}

function escapeHtml(str: string): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function resolveRelativeUrlsInHtml(html: string, baseUrl: string): string {
  try {
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("img[src]").forEach((img) => {
      const src = img.getAttribute("src") || "";
      if (src && !/^(https?:|data:|blob:)/i.test(src)) {
        try {
          img.setAttribute("src", new URL(src, baseUrl).toString());
        } catch {}
      }
    });
    doc.querySelectorAll("a[href]").forEach((a) => {
      const href = a.getAttribute("href") || "";
      if (href && !/^(https?:|mailto:|tel:|#)/i.test(href)) {
        try {
          a.setAttribute("href", new URL(href, baseUrl).toString());
        } catch {}
      }
    });
    return doc.body.innerHTML;
  } catch {
    return html;
  }
}

function detectPrimaryScript(text: string): "kn" | "te" | "en" {
  const knCount = (text.match(/[\u0C80-\u0CFF]/g) || []).length;
  const teCount = (text.match(/[\u0C00-\u0C7F]/g) || []).length;
  if (teCount > knCount && teCount > 10) return "te";
  if (knCount > teCount && knCount > 10) return "kn";
  if (teCount > 0 && teCount >= knCount) return "te";
  if (knCount > 0) return "kn";
  return "en";
}

/**
 * Fetches a Markdown (.md) note, renders it with the same plugins as the in-app reader,
 * and opens a clean Print / Save as PDF preview window with Indic font shaping support.
 */
export async function openMarkdownPdfPreview(
  markdownUrl: string,
  title: string
): Promise<boolean> {
  const res = await fetch(markdownUrl, { cache: "no-cache" });
  if (!res.ok) {
    throw new Error(`Failed to fetch notes (HTTP ${res.status})`);
  }
  const rawMd = await res.text();
  const scriptLang = detectPrimaryScript(`${title}\n${rawMd}`);

  const rendered = renderToStaticMarkup(
    <ReactMarkdown
      remarkPlugins={[
        remarkFrontmatter,
        remarkGfm,
        remarkHardBreaks,
        remarkObsidianHighlight,
        remarkObsidianCallouts,
      ]}
      rehypePlugins={[
        rehypeRaw,
        [rehypeSanitize, obsidianSanitizeSchema],
      ]}
    >
      {rawMd}
    </ReactMarkdown>
  );

  const safeBodyHtml = resolveRelativeUrlsInHtml(rendered, markdownUrl);
  const today = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const runningTitle = escapeCssString(title);

  const printDoc = `<!DOCTYPE html>
<html lang="${scriptLang}" data-script="${scriptLang}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Mallanna&family=NTR&family=Noto+Serif+Kannada:wght@400;600;700&family=Suravaram&family=Tiro+Kannada:ital@0;1&display=swap" />
  <style>
    @page {
      size: A4;
      margin: 18mm 14mm 18mm 14mm;
      @top-right {
        content: "${runningTitle}";
        font-family: "Cambria", "Noto Serif Kannada", "Mallanna", Georgia, serif;
        font-size: 8pt;
        color: #64748b;
      }
      @bottom-left {
        content: "e-PATA · Vaiswanara";
        font-family: "Cambria", "Segoe UI", serif;
        font-size: 8pt;
        color: #64748b;
      }
      @bottom-center {
        content: "Page " counter(page) " of " counter(pages);
        font-family: "Cambria", "Segoe UI", serif;
        font-size: 9pt;
        color: #64748b;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: "Cambria", "Noto Serif Kannada", "Mallanna", "Nirmala UI", Georgia, serif;
      color: #1e293b;
      background: #f1f5f9;
      line-height: 1.7;
      font-size: 11pt;
      letter-spacing: 0 !important;
    }
    html[data-script="te"] body {
      font-family: "Cambria", "Mallanna", "Noto Serif Kannada", "Nirmala UI", Georgia, serif;
    }
    html[data-script="kn"] body {
      font-family: "Cambria", "Noto Serif Kannada", "Mallanna", "Nirmala UI", Georgia, serif;
    }
    .doc-body h1, .doc-body h2, .doc-body h3, .doc-body h4 {
      font-family: "Cambria", "Tiro Kannada", "Noto Serif Kannada", "Suravaram", Georgia, serif;
    }
    html[data-script="te"] .doc-body h1,
    html[data-script="te"] .doc-body h2,
    html[data-script="te"] .doc-body h3,
    html[data-script="te"] .doc-body h4 {
      font-family: "Cambria", "Suravaram", "Tiro Kannada", Georgia, serif;
      font-weight: 400;
    }
    .doc-header h1 {
      font-family: "Cambria", "Tiro Kannada", "Noto Serif Kannada", "NTR", Georgia, serif;
    }
    html[data-script="te"] .doc-header h1 {
      font-family: "Cambria", "NTR", "Suravaram", Georgia, serif;
      font-weight: 400;
      font-size: 22pt;
    }
    .print-toolbar {
      font-family: "Segoe UI", system-ui, sans-serif;
      position: sticky;
      top: 0;
      z-index: 100;
      background: #0f172a;
      color: #ffffff;
      padding: 10px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 0.9rem;
    }
    .print-toolbar button {
      background: #1a73e8;
      color: #ffffff;
      border: none;
      border-radius: 6px;
      padding: 7px 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .print-toolbar button.secondary {
      background: #334155;
    }
    .pdf-sheet {
      max-width: 800px;
      margin: 20px auto;
      background: #ffffff;
      padding: 32px 38px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
    }
    .doc-header {
      border-bottom: 2px solid #d97706;
      padding-bottom: 10px;
      margin-bottom: 20px;
    }
    .doc-header h1 {
      margin: 0 0 4px;
      font-size: 17pt;
      color: #0f172a;
      line-height: 1.35;
    }
    .doc-meta {
      font-size: 8.5pt;
      color: #64748b;
    }
    .doc-body h1, .doc-body h2, .doc-body h3, .doc-body h4 {
      color: #0f172a;
      margin-top: 1.25em;
      margin-bottom: 0.45em;
      page-break-after: avoid;
      break-after: avoid;
    }
    .doc-body p {
      margin: 0.55em 0;
    }
    .doc-body ul, .doc-body ol {
      padding-left: 22px;
    }
    .doc-body table {
      width: 100%;
      border-collapse: collapse;
      margin: 12px 0;
      font-size: 9.5pt;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .doc-body th, .doc-body td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: left;
      vertical-align: top;
    }
    .doc-body th {
      background: #f8fafc;
      font-weight: 700;
    }
    .doc-body blockquote,
    .doc-body .obsidian-callout {
      margin: 12px 0;
      padding: 10px 14px;
      border-left: 4px solid #d97706;
      background: #fffbeb;
      color: #334155;
      border-radius: 4px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .doc-body mark {
      background: #fef08a;
      padding: 0 2px;
      border-radius: 2px;
    }
    .doc-body pre {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 10px 12px;
      overflow-x: auto;
      font-size: 9pt;
    }
    .doc-body code {
      background: #f1f5f9;
      padding: 1px 4px;
      border-radius: 4px;
      font-size: 0.92em;
    }
    .doc-body pre code {
      background: transparent;
      padding: 0;
    }
    .doc-body img {
      max-width: 100%;
      height: auto;
      border-radius: 6px;
      margin: 8px 0;
    }
    @media print {
      body { background: #ffffff; }
      .print-toolbar { display: none !important; }
      .pdf-sheet {
        max-width: none;
        margin: 0;
        padding: 0;
        box-shadow: none;
      }
    }
  </style>
</head>
<body>
  <div class="print-toolbar">
    <div style="display:flex; flex-direction:column; gap:2px;">
      <strong>${escapeHtml(title)}</strong>
      <span style="font-size:0.75rem; color:#cbd5e1;">Tip: In Print dialog, turn OFF "Headers &amp; footers" and turn ON "Background graphics" before clicking Save as PDF.</span>
    </div>
    <div style="display:flex; gap:8px; flex-shrink:0;">
      <button type="button" onclick="(document.fonts ? document.fonts.ready : Promise.resolve()).then(function(){ window.print(); })">Print / Save as PDF</button>
      <button type="button" class="secondary" onclick="window.close()">Close</button>
    </div>
  </div>
  <main class="pdf-sheet">
    <header class="doc-header">
      <h1>${escapeHtml(title)}</h1>
      <div class="doc-meta">e-PATA Study Notes · ${escapeHtml(today)}</div>
    </header>
    <article class="doc-body">${safeBodyHtml}</article>
  </main>
</body>
</html>`;

  if (Capacitor.isNativePlatform()) {
    const sheet = document.createElement("div");
    sheet.innerHTML = `
      <header style="border-bottom:2px solid #d97706;padding-bottom:10px;margin-bottom:16px;">
        <h1 style="margin:0;font-size:20px;color:#111827;">${escapeHtml(title)}</h1>
        <div style="font-size:12px;color:#64748b;margin-top:4px;">e-PATA Study Notes · ${escapeHtml(today)}</div>
      </header>
      <article style="font-size:14px;line-height:1.65;color:#1f2937;">${safeBodyHtml}</article>
    `;
    await printElementOrExportPdf(sheet, `${title}.pdf`, title);
    return true;
  }

  const win = window.open("", "_blank");
  if (!win) {
    throw new Error("Popup blocked. Please allow popups for this site.");
  }
  win.document.open();
  win.document.write(printDoc);
  win.document.close();
  win.focus();
  return true;
}
