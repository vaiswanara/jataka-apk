import assert from "node:assert/strict";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkFrontmatter from "remark-frontmatter";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import { createServer } from "vite";

const server = await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false },
});
after(() => server.close());

const { normalizeLesson, getLessonResources } = await server.ssrLoadModule("/src/lib/epata.ts");
const {
  extractTocHeadings,
  obsidianSanitizeSchema,
  rehypeUnicodeSlug,
  remarkHardBreaks,
  remarkObsidianCallouts,
  remarkObsidianHighlight,
  remarkObsidianWikiLinks,
} = await server.ssrLoadModule("/src/components/reader/markdownExtensions.ts");
const {
  DEFAULT_MD_PREFS,
  MD_BOOKMARKS_STORAGE_KEY,
  MD_PREFS_STORAGE_KEY,
  MD_PROGRESS_STORAGE_KEY,
  fetchMarkdownDocument,
  getMarkdownDocKey,
  isSafeLinkUrl,
  isValidMarkdownUrl,
  readMarkdownBookmarks,
  readMarkdownPrefs,
  readMarkdownProgress,
  resolveRelativeResourceUrl,
  saveMarkdownBookmarks,
  saveMarkdownPrefs,
  saveMarkdownProgress,
} = await server.ssrLoadModule("/src/components/reader/markdownReaderUtils.ts");

function renderMdToHtml(markdown, lessons = []) {
  const el = React.createElement(
    ReactMarkdown,
    {
      remarkPlugins: [
        remarkFrontmatter,
        remarkGfm,
        remarkHardBreaks,
        remarkObsidianHighlight,
        remarkObsidianCallouts,
        [remarkObsidianWikiLinks, { lessons }],
      ],
      rehypePlugins: [
        rehypeRaw,
        [rehypeSanitize, obsidianSanitizeSchema],
        rehypeUnicodeSlug,
      ],
    },
    markdown
  );
  return renderToStaticMarkup(el);
}

const MULTILINGUAL_FIXTURE = `---
title: Holistic Education & Jyotisha
author: e-PATA
---

# Holistic Education (ಸಮಗ್ರ ಶಿಕ್ಷಣ)

English introduction with ==important highlighted text== and escaped \\==not highlighted\\==.

> [!shloka] Bhagavad Gita
> कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।
> मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥

> [!commentary]
> <span class="kannada-serif">ಇದು ಕನ್ನಡ ವ್ಯಾಖ್ಯಾನ</span> and <span class="telugu-serif">ఇది తెలుగు వివరణ</span>.

## Summary
First summary section.

## Summary
Duplicate heading section.
`;

test("normalizeLesson preserves DOCX/PDF/NotebookLM and handles optional markdownUrl without inferring from .docx", () => {
  const docxOnly = normalizeLesson({
    id: "L1",
    playlist: "Course A",
    title: "Lesson 1",
    docxUrl: "https://example.test/notes/L1.docx",
  });
  assert.equal(docxOnly.docxUrl, "https://example.test/notes/L1.docx");
  assert.equal(docxOnly.markdownUrl, "");

  const mdOnly = normalizeLesson({
    id: "L2",
    playlist: "Course A",
    title: "Lesson 2",
    markdownUrl: "  https://example.test/notes/L2.md  ",
  });
  assert.equal(mdOnly.markdownUrl, "https://example.test/notes/L2.md");
  assert.equal(mdOnly.docxUrl, "");

  const both = normalizeLesson({
    id: "L3",
    playlist: "Course A",
    title: "Lesson 3",
    docxUrl: "https://example.test/L3.docx",
    markdownUrl: "https://example.test/L3.md",
    pdfLink: "https://example.test/L3.pdf",
    notebookUrl: "https://notebooklm.google.com/notebook/abc?authuser=1",
  });
  assert.equal(both.docxUrl, "https://example.test/L3.docx");
  assert.equal(both.markdownUrl, "https://example.test/L3.md");
  assert.equal(both.pdfLink, "https://example.test/L3.pdf");
  assert.equal(both.notebookUrl, "https://notebooklm.google.com/notebook/abc");

  const multi = normalizeLesson({
    id: "L4",
    playlist: "Course A",
    title: "Lesson 4",
    resources: [
      { type: "markdown", label: "Part 1", url: "https://example.test/p1.md" },
      { type: "markdown", label: "Part 2", url: "https://example.test/p2.md" },
      { type: "pdf", url: "https://example.test/slides.pdf" },
    ],
  });
  assert.equal(multi.markdownUrl, "https://example.test/p1.md");
  assert.equal(multi.pdfLink, "https://example.test/slides.pdf");
  assert.equal(getLessonResources(multi).length, 3);
});

test("Markdown pipeline strips YAML frontmatter, preserves verse line breaks, and renders multilingual text", () => {
  const html = renderMdToHtml(MULTILINGUAL_FIXTURE);
  assert.ok(!html.includes("author: e-PATA"));
  assert.ok(html.includes("ಸಮಗ್ರ ಶಿಕ್ಷಣ"));
  assert.ok(html.includes("कर्मण्येवाधिकारस्ते"));
  assert.ok(html.includes("ಇದು ಕನ್ನಡ ವ್ಯಾಖ್ಯಾನ"));
  assert.ok(html.includes("ఇది తెలుగు వివరణ"));
  assert.ok(html.includes("<br/>") || html.includes("<br>"));
});

test("Obsidian ==highlight== renders foreground span and ignores code blocks and escaped sequences", () => {
  const md = `
Prose ==highlighted== and \\==escaped==.

\`inline ==code==\`

\`\`\`
fenced ==code==
\`\`\`
`;
  const html = renderMdToHtml(md);
  assert.ok(html.includes('<span class="md-highlight-text">highlighted</span>'));
  assert.ok(html.includes("==escaped=="));
  assert.ok(html.includes("<code>inline ==code==</code>"));
  assert.ok(html.includes("fenced ==code=="));
  assert.equal((html.match(/md-highlight-text/g) || []).length, 1);
});

test("Approved HTML classes work while unsafe scripts, event handlers, and javascript URLs are stripped", () => {
  const md = `
<span class="red">Red</span> <span class="sanskrit-text">संस्कृतम्</span>
<script>alert('xss')</script>
<img src="x" onerror="alert(1)" />
<a href="javascript:alert(1)">Bad Link</a>
<iframe src="https://evil.test"></iframe>
`;
  const html = renderMdToHtml(md);
  assert.ok(html.includes('<span class="red">Red</span>'));
  assert.ok(html.includes('<span class="sanskrit-text">संस्कृतम्</span>'));
  assert.ok(!html.includes("<script"));
  assert.ok(!html.includes("onerror"));
  assert.ok(!html.includes("javascript:"));
  assert.ok(!html.includes("<iframe"));
});

test("Obsidian callouts and WikiLinks resolve against published lessons with safe fallbacks", () => {
  const published = [
    normalizeLesson({
      id: "KA02",
      playlist: "Jyotisha",
      title: "KA02 Notes",
      markdownUrl: "https://example.test/ka02.md",
    }),
  ];
  const md = `
> [!note]
> Note body.

See [[KA02 Notes]] and [[Private Vault Note]].
`;
  const html = renderMdToHtml(md, published);
  assert.ok(html.includes('data-callout="note"'));
  assert.ok(html.includes('href="https://example.test/ka02.md"'));
  assert.ok(html.includes('class="md-unresolved-link"'));
});

test("TOC extraction and rehypeUnicodeSlug generate matching unique IDs for duplicate and multilingual headings", () => {
  const headings = extractTocHeadings(MULTILINGUAL_FIXTURE);
  const html = renderMdToHtml(MULTILINGUAL_FIXTURE);
  assert.equal(headings.length, 3);
  assert.equal(headings[1].id, "summary");
  assert.equal(headings[2].id, "summary-1");
  assert.ok(html.includes(`id="${headings[0].id}"`));
  assert.ok(html.includes('id="summary"'));
  assert.ok(html.includes('id="summary-1"'));
});

test("Relative resource URL resolution and URL validation work safely", () => {
  assert.equal(isValidMarkdownUrl("https://example.test/notes/ch1.md"), true);
  assert.equal(isValidMarkdownUrl("./notes/ch1.md"), true);
  assert.equal(isValidMarkdownUrl("javascript:alert(1)"), false);
  assert.equal(isSafeLinkUrl("javascript:alert(1)"), false);
  assert.equal(
    resolveRelativeResourceUrl("./images/chart.png", "https://example.test/course/ch1.md"),
    "https://example.test/course/images/chart.png"
  );
});

test("Namespaced localStorage preferences, progress, and bookmarks persist without colliding with DOCX keys", () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  store.set("epata_reader_prefs_v1", JSON.stringify({ theme: "nord", fontSize: 16 }));

  saveMarkdownPrefs({ ...DEFAULT_MD_PREFS, theme: "sepia", fontSize: 21 });
  assert.deepEqual(readMarkdownPrefs().theme, "sepia");
  assert.equal(readMarkdownPrefs().fontSize, 21);
  // DOCX settings remain untouched
  assert.equal(JSON.parse(store.get("epata_reader_prefs_v1")).theme, "nord");

  const key = getMarkdownDocKey("https://example.test/ka01.md", "KA01");
  saveMarkdownProgress(key, { percent: 45, headingId: "summary", scrollTop: 320, updatedAt: 1000 });
  assert.equal(readMarkdownProgress(key)?.percent, 45);
  assert.equal(readMarkdownProgress(key)?.headingId, "summary");

  saveMarkdownBookmarks(key, [{ id: "b1", headingId: "summary", title: "Summary", percent: 45, createdAt: 1000 }]);
  assert.equal(readMarkdownBookmarks(key).length, 1);

  assert.notEqual(MD_PREFS_STORAGE_KEY, "epata_reader_prefs_v1");
  assert.notEqual(MD_PROGRESS_STORAGE_KEY, "epata_progress");
  assert.notEqual(MD_BOOKMARKS_STORAGE_KEY, "epata_bookmarks");
});

test("fetchMarkdownDocument handles invalid URLs, HTTP errors, and offline Cache API fallback", async () => {
  await assert.rejects(() => fetchMarkdownDocument("javascript:alert(1)"), /Invalid or unsupported/);

  const cacheStore = new Map();
  globalThis.caches = {
    open: async () => ({
      put: async (url, res) => cacheStore.set(url, res),
      match: async (url) => cacheStore.get(url),
    }),
  };

  // Online fetch succeeds and populates cache
  globalThis.fetch = async () =>
    new Response("# Cached Heading\nHello", {
      status: 200,
      headers: { "Content-Type": "text/markdown; charset=utf-8" },
    });
  const online = await fetchMarkdownDocument("https://example.test/offline-test.md");
  assert.equal(online.fromCache, false);
  assert.ok(online.content.includes("Cached Heading"));

  // Offline fetch fails -> falls back to cached copy
  globalThis.fetch = async () => {
    throw new TypeError("Network offline");
  };
  const offline = await fetchMarkdownDocument("https://example.test/offline-test.md");
  assert.equal(offline.fromCache, true);
  assert.ok(offline.content.includes("Cached Heading"));

  // 404 error is never cached and throws a recoverable error
  globalThis.fetch = async () => new Response("Not Found", { status: 404 });
  await assert.rejects(() => fetchMarkdownDocument("https://example.test/missing.md"), /HTTP 404/);
});
