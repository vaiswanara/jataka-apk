# Project Changelog

> All notable feature additions, modifications, and bug fixes are logged here in **reverse chronological order (latest on top)**.

---

## 2026-12-17

### 13:24 IST — [Added] Instant Zero-Bloat Android Launch Screen (`launch_background.xml`)
- **Files:** `apps/web/android/app/src/main/res/drawable/launch_background.xml`, `apps/web/android/app/src/main/res/values/styles.xml`
- **Change:** Added a lightweight XML `launch_background.xml` reusing `@mipmap/ic_launcher_foreground` centered on white for `AppTheme.NoActionBarLaunch`, eliminating the 4–5 second blank white screen during WebView cold start without adding any image bloat.

### 12:55 IST — [Fixed] Android Print/PDF Support Across All Pages (Matrimony Book, Analyzer, Backtester, Command Palette, Reader)
- **Files:** `apps/web/src/lib/printHelper.ts`, `apps/web/src/components/MatrimonyBookPage.tsx`, `apps/web/src/components/JatakaAnalyzerPage.tsx`, `apps/web/src/components/EventBacktester.tsx`, `apps/web/src/components/CommandPalette.tsx`, `apps/web/src/components/reader/markdownPdfExport.tsx`
- **Change:** Added `printElementOrExportPdf` in `printHelper.ts` (keeping `window.print()` unchanged on web while capturing paginated A4 PDF + opening the native Share/Print sheet on Capacitor Android) and wired it into Matrimony Book, Jataka Analyzer, Event Backtester, Command Palette, and e-PATA Markdown Reader PDF export.

### 12:38 IST — [Removed] Redundant Native Android Splash Screen Images (~15.6 MB Saved)
- **Files:** `apps/web/android/app/src/main/res/values/styles.xml`, `apps/web/android/app/src/main/res/drawable*/`, `apps/web/assets/splash.png`
- **Change:** Removed all generated native Android `splash.png` files (saving ~15.6 MB) and set `AppTheme.NoActionBarLaunch` background to `@android:color/white` while keeping the `e-Jataka` app launcher icon, eliminating the duplicate logo splash on launch.

### 12:28 IST — [Added] Android App Launcher Icons & Splash Screens from e-Jataka Logo
- **Files:** `apps/web/assets/`, `apps/web/android/app/src/main/res/`, `apps/web/package.json`, `package-lock.json`
- **Change:** Generated Android adaptive launcher icons and splash screens using `@capacitor/assets` from `apps/web/public/icon-512.png` and `apps/web/public/logo.png`.

### 12:25 IST — [Fixed] Faster Mobile PDF Rendering & Android Storage Fallback
- **Files:** `apps/web/src/lib/printHelper.ts`, `apps/web/src/components/PrintReportPreview.tsx`
- **Change:** Lowered `html2canvas` scale to `1.5` on native Capacitor for faster PDF rendering, added automatic fallback to `Directory.Cache` + native `Share` sheet when `Directory.Documents` write is blocked by Android Scoped Storage, and surfaced detailed error messages on failure.

### 12:10 IST — [Added] Native Android PDF Save, Share Sheet & In-App Back Navigation
- **Files:** `apps/web/src/lib/printHelper.ts`, `apps/web/src/components/PrintReportPreview.tsx`, `apps/web/src/main.tsx`, `apps/web/src/App.tsx`, `apps/web/package.json`, `package-lock.json`
- **Change:** Added `@capacitor/filesystem` and `@capacitor/share` so Download PDF saves directly to `Documents/<file>.pdf` with a clear status message, added a Share PDF button (for WhatsApp, Telegram, etc.), routed Print on native Android to the Share/Print sheet, and wired the Android hardware back button to close modals/sidebar and navigate back through visited pages before minimizing on Home.

### 11:55 IST — [Fixed] Print CSS Preload Error & Faster Page Transitions
- **Files:** `apps/web/vite.config.ts`
- **Change:** Set `build.cssCodeSplit: false` in Vite config so all stylesheets bundle into a single CSS file, fixing `Unable to preload CSS for https://localhost/assets/printReport-*.css` when opening Jataka/Matching Print modals in Android WebView and eliminating per-page CSS chunk loading delays.

### 11:40 IST — [Fixed] Async WASM Instantiation for Android WebView Main Thread
- **Files:** `engine/lib/browser/panchangam.js`, `apps/web/vite.config.ts`
- **Change:** Replaced synchronous `new WebAssembly.Module` + `new WebAssembly.Instance` with top-level `await WebAssembly.instantiate(...)` and updated Vite build target to `es2022`, resolving Android WebView's `RangeError: WebAssembly.Compile is disallowed on the main thread` for WASM buffers larger than 4KB.

### 11:30 IST — [Fixed] Offline Startup Hang in Capacitor Android APK
- **Files:** `apps/web/index.html`
- **Change:** Made the Google Fonts stylesheet non-blocking (`media="print"` + `onload`), skipped `sw.js` service worker registration in `index.html` when running inside native Capacitor, and surfaced boot-time errors/rejections on the startup screen.

### 09:38 IST — [Added] Capacitor Android APK Setup & Cloud Build Workflow
- **Files:** `apps/web/capacitor.config.ts`, `apps/web/android/`, `apps/web/src/main.tsx`, `apps/web/package.json`, `package.json`, `.github/workflows/android-apk.yml`
- **Change:** Added `@capacitor/core`, `@capacitor/app`, `@capacitor/cli`, and `@capacitor/android` to package the web app as an offline-ready Android APK, skipped service worker registration on native Capacitor, added Android hardware back-button handling, added `android:sync`/`android:open` npm scripts, and configured a GitHub Actions workflow to build and upload `app-debug.apk`.

### 08:40 IST — [Added] Export Sandhya Timings (CSV & RFC 5545 ICS) in Sandhya Kala Page
- **Files:** `apps/web/src/lib/sandhyaExport.ts`, `apps/web/src/components/SandhyaKalaTab.tsx`, `apps/web/src/styles/sankalpaPage.css`, `apps/web/tests/sandhyaExport.test.ts`, `apps/web/package.json`
- **Change:** Added a compact, client-side Export Sandhya Timings panel to the Sandhya Kala page reusing `calculateNityaKarmaDay` and the active/default location, supporting 30/90/365-day ranges, independent Pratah/Madhyahnika/Sayam selection, English/Kannada/Telugu export titles (with English-only UI), Apple Shortcuts-compatible CSV (`Title,DateTime` with ISO 8601 timezone offsets), and RFC 5545 `.ics` (`text/calendar`) with UTC timestamps, deterministic UIDs, CRLF endings, 75-octet UTF-8 folding, and configurable `VALARM` alerts (0/5/10/15 min).

## 2026-12-16

### 21:25 IST — [Added] Sandhya kala Tab in Daily Panchanga Page
- **Files:** `apps/web/src/components/SankalpaPage.tsx`, `apps/web/src/lib/nityaKarma.ts`, `apps/web/src/lib/nityaKarmaCopy.ts`, `apps/web/src/styles/sankalpaPage.css`, `apps/web/src/engine/panchangam.ts`, `apps/web/src/App.tsx`, `apps/web/src/lib/settings.ts`, `apps/web/tests/nityaKarma.test.mjs`, `Nitya_Karma_Kala_Reference.md`
- **Change:** Added Sandhya kala Tab in Daily Panchanga Page with Date & Location, Sankalpa summary (opening the preserved `SankalpaModal` on demand), Solar & Day Details, Trikala Sandhyavandana, 9 Nitya Karma Kalas, Standard/Vedic time formats, English/Kannada/Telugu translations, and scriptural references.

## 2026-12-15

### 22:02 IST — [Modified] Added NotebookLM URL for MANA:SHASTRA (Kannada) Playlist
- **Files:** `apps/web/src/data/lessons.json`
- **Change:** Set `notebookUrl` to `https://notebook.google.com/notebook/6e2650e2-3b28-4083-bbd1-87eefccd3398` across all 141 lessons in the `MANA:SHASTRA(ಕನ್ನಡ)` playlist.

### 19:20 IST — [Modified] Updated NotebookLM URLs for 2025 Jyotisha Kannada & Telugu Playlists
- **Files:** `apps/web/src/data/lessons.json`
- **Change:** Updated `notebookUrl` on all 76 lessons in `JYOTISHA(ಕನ್ನಡ)-2025` and all 76 lessons in `JYOTISHA(తెలుగు)-2025` to the new unified NotebookLM URLs (`0c9a178e-64f0-4a00-a8f2-9944124b9e98` and `e93cc982-bd4c-4251-9661-afa2c93017d6`).

### 14:19 IST — [Added] Saved Profile Picker in Advanced Jataka Controls Bar
- **Files:** `apps/web/src/components/AdvancedSuitePage.tsx`
- **Change:** Added a `Saved Profile` dropdown to the primary controls bar in Advanced Jataka that loads Date, Time, Place, Latitude, Longitude, Altitude, and Timezone Offset (respecting manual coordinates/offset when saved), auto-syncs on `PROFILES_CHANGE_EVENT`, and includes the profile's name in generated AI prompts.

### 14:06 IST — [Fixed] Core Web Vitals: Improved INP Responsiveness on Section Switch, Jataka Toggle & Muhurtha Apply
- **Files:** `apps/web/src/App.tsx`, `apps/web/src/components/JatakaPage.tsx`, `apps/web/src/components/SunriseMuhurthaFinder.tsx`
- **Change:** Wrapped `e-Jataka`/`e-PATA` section switches, page navigation, and Jataka Natal/Transit mode toggles in React `startTransition`, and deferred `rerunReportWithConditions` to after the next paint when closing the Muhurtha Finder temporary conditions dialog so click feedback renders immediately.

### 14:03 IST — [Fixed] Core Web Vitals: Fixed Footer CLS Jump & Prioritized Home Hero Logo LCP
- **Files:** `apps/web/src/styles/navigation.css`, `apps/web/src/components/HomePage.tsx`
- **Change:** Converted `.app-content-wrapper` to a column flex container with `flex: 1 0 auto` on primary content so `footer.app-global-footer` stays anchored at the bottom while lazy pages load (eliminating the #1 CLS shift). Added `width={165}`, `height={165}`, `fetchPriority="high"`, and `decoding="sync"` to the Home hero logo image to improve LCP.

### 13:22 IST — [Added] Multilingual Help Guide Popup (English / Kannada / Telugu) in Advanced Jataka
- **Files:** `apps/web/src/components/AdvancedJatakaHelpModal.tsx`, `apps/web/src/components/AdvancedSuitePage.tsx`, `apps/web/src/styles/advancedSuite.css`
- **Change:** Added a compact `Help` button before the `Now` button in the Advanced Jataka header opening a responsive popup modal with `English`, `ಕನ್ನಡ (Kannada)`, and `తెలుగు (Telugu)` tabs covering every feature, tab, AI prompt builder option, and pro tips.

### 13:12 IST — [Added] Expanded AI Prompt Builder in Advanced Jataka with Full Customization
- **Files:** `apps/web/src/lib/horoscopeSuite.ts`, `apps/web/src/components/AdvancedSuitePage.tsx`, `apps/web/src/styles/advancedSuite.css`
- **Change:** Added response language/tone selector (`English`, `Telugu`, `Kannada`, `Hindi`, `Simple Layman`), detail level (`Short`/`Standard`/`Deep`), mode-specific focus topic presets, section toggles (`Vargas`, `Vargottama`, `Upagrahas`, `Ephemeris`, `Outer Planets`), saved-profile Dual-Profile picker for `Match` mode, custom question textarea, token/word/char stats badge, `.md` download, and one-click `Copy & Open` buttons for ChatGPT, Gemini, and Claude.

### 12:59 IST — [Added] Compact AI Prompt Export (Jataka / Match / Muhurtha) in Advanced Jataka
- **Files:** `apps/web/src/lib/horoscopeSuite.ts`, `apps/web/src/components/AdvancedSuitePage.tsx`
- **Change:** Added `formatSuiteAiPrompt` and a `Compact AI Prompt Export` card in the `JSON Export & AI Payload` tab with `Jataka`, `Match`, and `Muhurtha` mode toggles, live preview, and one-click `Copy AI Prompt`.

## 2026-12-14

### 17:31 IST — [Modified] Revised Support Page Content in Telugu, Kannada & English (Added 2009 Live Classes & Awareness Mission)
- **Files:** `apps/web/src/components/SupportPage.tsx`
- **Change:** Updated `en`, `kn`, and `te` text in `SUPPORT_LANG_CONTENT` with the latest revision covering continuous Live Classes since 2009, preventing exploitation through genuine awareness, and positioning `e-PATA` and `e-JATAKA` as supportive learning tools.

### 17:19 IST — [Modified] Updated Support Page Content in Telugu, Kannada & English
- **Files:** `apps/web/src/components/SupportPage.tsx`
- **Change:** Replaced the `en`, `kn`, and `te` headings, paragraphs, and conclusion text in `SUPPORT_LANG_CONTENT` with the revised Amrutha Vruthi content referencing `e-PATA` and `e-JATAKA`.

### 11:09 IST — [Added] Custom Conditions Support for Bride & Groom Specific Rules Tabs in Match Finder
- **Files:** `apps/web/src/components/MatchFinderPage.tsx`
- **Change:** Added `FinderCustomRuleSettings` to both the **Bride Specific Rules** (`event="custom-match-bride"`) and **Groom Specific Rules** (`event="custom-match-groom"`) tabs inside the Match & Chart Conditions modal, wired to each person's birth date/place for live preview and matching the existing evaluation logic in `matchConditions.ts`.

## 2026-12-13

### 05:22 IST — [Modified] Redesigned e-PATA Resources Modal Popup UI
- **Files:** `apps/web/src/components/EpataPage.tsx`, `apps/web/src/styles/epata.css`
- **Change:** Separated the resource source type badge onto its own top row, removed ellipsis truncation so full resource names wrap cleanly across the card width, tightened modal/card spacing to reduce empty space, and hid button text on mobile (`<= 640px`) so action buttons render as compact icon-only controls on one row.

## 2026-12-12

### 21:31 IST — [Added] Full Course PDF Banner Link, Running Headers/Footers, Font-Ready Print, Tips & PDF Size Check
- **Files:** `apps/web/src/components/reader/markdownPdfExport.tsx`, `apps/web/src/lib/epata.ts`, `apps/web/src/components/EpataPage.tsx`, `epata-admin.html`
- **Change:** Added textbook-style running header (`@top-right`), `e-PATA · Vaiswanara` footer (`@bottom-left`), `document.fonts.ready` wait before printing, and a Print Checklist Tip in both PDF previews; added PDF file size check/warning (`> 10 MB`) and `coursePdfs` attach/publish flow in `epata-admin.html` `Compile Book` tab; and wired `getCoursePdfUrl()` to render a `Full Course PDF` button in the `EpataPage` course banner.

### 21:27 IST — [Added] Page Numbers (`Page X of Y`) in Markdown & Compile Book PDF Exports
- **Files:** `apps/web/src/components/reader/markdownPdfExport.tsx`, `epata-admin.html`
- **Change:** Added CSS Paged Media `@page { @bottom-center { content: "Page " counter(page) " of " counter(pages); } }` page numbering (suppressed on the Cover Page via `@page :first` when Cover Page is enabled in `Compile Book`).

### 21:26 IST — [Modified] Applied Custom Kannada, Telugu, and English Typography for Markdown PDF Exports
- **Files:** `apps/web/src/components/reader/markdownPdfExport.tsx`, `epata-admin.html`
- **Change:** Added automatic script detection (`kn` / `te` / `en`) and loaded Google Fonts (`Noto Serif Kannada`, `Tiro Kannada`, `Mallanna`, `Suravaram`, `NTR`) alongside `Cambria` for English text in both single-lesson PDF previews and the admin `Compile Book` PDF preview.

### 21:23 IST — [Modified] Replaced Markdown Download Button with PDF Export in e-PATA Resources Popup
- **Files:** `apps/web/src/components/reader/markdownPdfExport.tsx`, `apps/web/src/components/EpataPage.tsx`
- **Change:** Added a lazy-loaded `openMarkdownPdfPreview()` helper that renders Markdown notes using the reader's remark/rehype plugins into a print-ready preview window with Kannada/Telugu/Sanskrit Indic font support for `Save as PDF`, and replaced the `Download` button with `PDF` for `markdown` entries only in the e-PATA Resources modal (`Read`, `Copy`, `PDF`).

### 21:17 IST — [Fixed] Strictly Filter Compile Book Tab to `.md` / `.markdown` Files Only
- **Files:** `epata-admin.html`
- **Change:** Added `isMarkdownFileUrl()` check inside `collectLessonMarkdowns()` so `.json` and other non-Markdown URLs are excluded from the Compile Book list, count badge, PDF print preview, and combined `.md` download.

### 10:59 IST — [Modified] Professional Desktop Layout for e-Jataka & e-PATA Home Page
- **Files:** `apps/web/src/styles/homePage.css`
- **Change:** Added a `@container home (inline-size >= 760px)` desktop layout with a horizontal hero banner card, multi-column responsive module cards (`auto-fill, minmax(220px, 1fr)`), and a compact shared-tools utility grid with full light/dark theme support, while leaving the existing mobile view (`<= 640px`) untouched.

### 09:42 IST — [Added] Blocking Conditions Strip, Diff Summary, Custom Rules Toggle & Save as New Profile in Temporary Conditions
- **Files:** `apps/web/src/lib/sunriseFinderConditions.ts`, `apps/web/src/components/SunriseMuhurthaFinder.tsx`, `apps/web/src/styles/sunriseMuhurtha.css`
- **Change:** Enhanced the Temporary Search Conditions popup with a one-click `Blocking this search` chip strip and temporary Custom Rules toggles, and upgraded the `Temporary Conditions Active` banner with a `summarizeConditionDiff` change summary (`Removed` / `Added` / `Modified`) plus an inline `Save as New Profile` action.

### 09:35 IST — [Added] Temporary Conditions Popup in Muhurtha Finder Search Results
- **Files:** `apps/web/src/components/SunriseMuhurthaFinder.tsx`, `apps/web/src/styles/sunriseMuhurtha.css`
- **Change:** Added a `Conditions` button in the Search Results header opening a Temporary Search Conditions popup where users can temporarily add or remove conditions and re-scan the current search results without modifying or saving to the selected profile, along with a `Temporary Conditions Active` banner and `Reset to Profile` action.

## 2026-12-11

### 19:38 IST — [Fixed] Kannada & Telugu Conjunct (Ottakshara/Vattu) Rendering in Jataka & Matching Print PDFs
- **Files:** `apps/web/src/styles/printReport.css`
- **Change:** Forced `letter-spacing: 0 !important`, normalized `font-style` on `.print-sloka`, and prioritized Indic system fonts (`Nirmala UI`, `Noto Sans Kannada`, `Tunga`, `Noto Sans Telugu`, `Gautami`) for `data-lang="kn"` and `data-lang="te"` so `html2canvas` PDF export renders joined conjuncts instead of splitting characters.

### 16:37 IST — [Modified] Resource Type Display Labels in e-PATA Resources Popup
- **Files:** `apps/web/src/components/EpataPage.tsx`
- **Change:** Updated resource type display labels in the Resources modal to `Docx`, `MarkDown`, `PDF`, `NotebookLM`, `Web Resources`, and `YouTube`.

### 16:15 IST — [Modified] Single `Resources (N)` Card Button, Multi-Resource Popup & Dynamic Admin Repeater
- **Files:** `apps/web/src/lib/epata.ts`, `apps/web/src/lib/epataBrowse.ts`, `apps/web/src/components/EpataPage.tsx`, `apps/web/src/styles/epata.css`, `epata-admin.html`, `apps/web/tests/markdownReader.test.mjs`
- **Change:** Replaced multiple lesson card icon buttons with a single `Resources (N)` button opening the unified popup (with direct `Read` buttons for DOCX/Markdown and full multi-resource support via `LessonResource[]`), and upgraded `epata-admin.html` Add/Edit modal to a dynamic dropdown-based resource repeater supporting multiple URLs per type.

### 15:10 IST — [Added] Independent Markdown Book Reader for e-PATA Vedic Classroom
- **Files:** `apps/web/src/components/reader/MarkdownReaderModal.tsx`, `apps/web/src/components/reader/markdownExtensions.ts`, `apps/web/src/components/reader/markdownReaderUtils.ts`, `apps/web/src/components/reader/markdown-reader.css`, `apps/web/src/components/EpataPage.tsx`, `apps/web/src/lib/epata.ts`, `apps/web/src/lib/epataBrowse.ts`, `apps/web/src/styles/epata.css`, `apps/web/package.json`, `apps/web/tests/markdownReader.test.mjs`, `apps/web/tests/epataBrowse.test.mjs`
- **Change:** Added a lazy-loaded, independent Markdown Book Reader (`MarkdownReaderModal`) supporting GFM, YAML frontmatter stripping, multilingual typography (English, Kannada, Telugu, Sanskrit), Obsidian `==highlight==` foreground text, callouts (`note`, `shloka`, `commentary`, `warning`, `tip`), published `[[WikiLinks]]`, strict HTML sanitization, automatic TOC, in-document search, bookmarks, reading progress, and offline Cache API fallback, while leaving `DocxReaderModal.tsx` untouched.

## 2026-12-10


### 16:33 IST — [Modified] Optimize Initial Bundle & Test Runner Cleanup
- **Files:** `apps/web/src/App.tsx`, `apps/web/package.json`
- **Change:** Lazy-loaded `CommandPalette`, `KeyboardShortcutsModal`, and `syncRemotePresets` in `App.tsx` so initial page paint does not eagerly bundle or parse them on startup, and updated `npm test` in `apps/web/package.json` to emit its temporary bundle to `os.tmpdir()` instead of the repo.

### 16:15 IST — [Added] Naama Nakshatra Akshara (Starting Syllable) in Jataka Panchanga Section
- **Files:** `apps/web/src/lib/naamaAkshara.ts`, `apps/web/src/components/BirthPanchangaCard.tsx`, `apps/web/tests/coreEngine.test.ts`
- **Change:** Added a 27-Nakshatra × 4-Pada Naama Akshara lookup (`getNaamaAkshara`) and displayed the English & Devanagari starting syllable in brackets beside the Nakshatra in the Jataka Panchanga card (e.g., `Ashwini-3 (Cho | चो)`).

### 13:58 IST — [Added] Resizable Split View Panes (Drag Divider & 50/50 Reset)
- **Files:** `apps/web/src/styles/splitWorkspace.css`, `apps/web/src/App.tsx`
- **Change:** Added a draggable vertical resizer bar between the left and right Split View panes (clamped 25%–75% and persisted in `ejataka-split-ratio`), double-click on the divider or click the `50/50` ratio pill in the toolbar to reset widths.

### 13:02 IST — [Added] Drive/JSON Backup for Notes & Presets, `?` Shortcuts Modal, Bhava Revision Tracker & Engine Tests
- **Files:** `apps/web/src/lib/masterBackup.ts`, `apps/web/src/components/KeyboardShortcutsModal.tsx`, `apps/web/src/styles/keyboardShortcuts.css`, `apps/web/src/App.tsx`, `apps/web/src/components/CommandPalette.tsx`, `apps/web/src/components/StudentLearningPage.tsx`, `apps/web/tests/coreEngine.test.ts`, `apps/web/package.json`
- **Change:** Included `consultationNotes` and `workspacePresets` in `masterBackup.ts` (covering both Google Drive Sync and JSON backup/restore), added a `?` Keyboard Shortcuts Cheat Sheet modal (also in `Ctrl+K`), added a persisted `Mark Revised (N/12)` tracker in Bhava Explorer (`StudentLearningPage`), and added `npm --prefix apps/web test` core engine unit tests (`calculateJataka`, `calculateAshtakuta`, and `analyzerExportHelpers`).

### 12:44 IST — [Added] Analyzer Topics, Match Quick Action, Matrimony Book Search & Utilities in `Ctrl+K`
- **Files:** `apps/web/src/components/CommandPalette.tsx`, `apps/web/src/components/JatakaAnalyzerPage.tsx`
- **Change:** Expanded the `Ctrl+K` Command Palette to search Jataka Analyzer Topics (opening the chosen topic directly), Matrimony Book alliance entries, a `Match` quick button on Birth Profiles, and utility actions (`Print / Save PDF` and `Sync Now with Google Drive` / Backup Settings).

### 12:36 IST — [Modified] Performance & Storage Hardening (IndexedDB Mirroring, Profile Pagination & Static Imports)
- **Files:** `apps/web/src/lib/indexedDbStore.ts`, `apps/web/src/lib/consultationNotes.ts`, `apps/web/src/lib/workspacePresets.ts`, `apps/web/src/components/ProfilesPage.tsx`, `apps/web/src/lib/sunriseSavedSearches.ts`
- **Change:** Mirrored `ejataka-consultation-notes-v1` and `ejataka-workspace-presets-v1` to IndexedDB via `writeMirroredStorage` to avoid the ~5 MB `localStorage` cap, added 60-item pagination (`Show 60 More` / `Show All`) in `ProfilesPage.tsx` for smooth mobile scrolling on large client lists, and replaced mixed dynamic/static imports in `sunriseSavedSearches.ts` with static imports.

### 12:30 IST — [Fixed] Instant SPA Navigation in Sidebar (Eliminate Full-Page Reloads)
- **Files:** `apps/web/src/components/Sidebar.tsx`
- **Change:** Intercepted normal left-clicks on `href`-backed Sidebar menu items (`Jataka Analyzer`, `Muhurtha Finder`, `Match Finder`, `Dasha Gochara Lab`, `Tools`, `Lessons`, etc.) with `e.preventDefault()` + `onSelectPage(id)` so switching pages happens instantaneously in-memory without triggering a full-page reload and `Loading e-Jataka…` splash screen (while preserving `Ctrl`/`Cmd`/middle-click new-tab behavior).

### 12:18 IST — [Added] Workspace Presets (1-Click Context Switch)
- **Files:** `apps/web/src/lib/workspacePresets.ts`, `apps/web/src/App.tsx`, `apps/web/src/components/CommandPalette.tsx`, `apps/web/src/components/JatakaAnalyzerPage.tsx`
- **Change:** Added built-in Consultation Workspace Presets (`Career Consultation`, `Marriage Consultation`, `Gochara / Transit Review`, `Prashna + Daily Panchanga`, `Full Kundali + Analyzer`) plus custom user-saved presets inside `Ctrl+K` Command Palette that switch primary page, split pane, Analyzer divisional/transit chart, and matching topic in one click.

### 12:10 IST — [Added] Side-by-Side Split Workspace (Dual View) & `Others` Topic in Consultation Log
- **Files:** `apps/web/src/styles/splitWorkspace.css`, `apps/web/src/App.tsx`, `apps/web/src/components/CommandPalette.tsx`, `apps/web/src/components/ConsultationLogModal.tsx`
- **Change:** Added a desktop Side-by-Side Split Workspace (`Split View` button and `Ctrl+K` action) with an independently scrollable right pane, tool switcher (`Jataka`, `Jataka Analyzer`, `Prashna`, `Daily Panchanga`, `Profiles`, `Dasha Gochara Lab`, `AstroTerminal`, `Match Finder`, `Muhurtha Finder`), and `Swap` panes button; also added `Others` to Consultation Log topics.

### 12:02 IST — [Added] Client Log, Screen-Share Privacy Mode & Interactive Dasha Life Timeline
- **Files:** `apps/web/src/lib/consultationNotes.ts`, `apps/web/src/components/ConsultationLogModal.tsx`, `apps/web/src/styles/consultationLog.css`, `apps/web/src/components/ProfilesPage.tsx`, `apps/web/src/App.tsx`, `apps/web/src/components/CommandPalette.tsx`, `apps/web/src/components/DashaLifeTimeline.tsx`, `apps/web/src/styles/dashaTimeline.css`, `apps/web/src/components/JatakaAnalyzerPage.tsx`
- **Change:** Added per-profile  Log & Prediction Outcome Tracker (`Pending`/`Accurate`/`Partial`/`Missed`) and a Screen-Share Privacy Mode toggle (blurring birth details & notes until hovered, also available in `Ctrl+K`), plus a collapsible interactive `Life Timeline (Dasha Track)` in Jataka Analyzer to inspect Mahadashas/Antardashas and snap the Analysis Date in one click.

### 11:54 IST — [Fixed] Single-Row Bottom Navigation Bar & Streamlined Home Shortcuts
- **Files:** `apps/web/src/styles/navigation.css`, `apps/web/src/components/BottomStatusBar.tsx`
- **Change:** Replaced the fixed 5-column grid on `.bottom-bar-inner` with `grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr)` so any number of icons always renders in a single row, and removed `Match` (from `jataka` section) plus `Practice` and `Tools` (from `epata` section) in `BottomStatusBar.tsx`.

### 11:45 IST — [Added] Global Command Palette (`Ctrl+K` / `⌘K`), WhatsApp Client Brief & AI Context Export
- **Files:** `apps/web/src/components/CommandPalette.tsx`, `apps/web/src/styles/commandPalette.css`, `apps/web/src/App.tsx`, `apps/web/src/components/BottomStatusBar.tsx`, `apps/web/src/lib/analyzerExportHelpers.ts`, `apps/web/src/components/JatakaAnalyzerPage.tsx`
- **Change:** Added a keyboard-driven `Ctrl+K` / `Cmd+K` Command Palette (plus a `Jump` button on the bottom bar) to search and open any page, action, or saved Birth Profile directly in Jataka or Jataka Analyzer (`?birthProfileId=`), and added one-click `Client Brief` (WhatsApp-ready summary) and `AI Context` (structured Markdown for ChatGPT/Claude/NotebookLM) buttons in Jataka Analyzer.

### 08:28 IST — [Modified] Persist User-Selected Topic Across Sessions (First-Time Default = `Preset`)
- **Files:** `apps/web/src/lib/jatakaAnalyzer.ts`, `apps/web/src/components/JatakaAnalyzerPage.tsx`, `apps/web/src/lib/matchConditions.ts`, `apps/web/src/components/SunriseMuhurthaFinder.tsx`, `apps/web/src/components/ResearchProfilesTab.tsx`
- **Change:** Added `readAnalyzerActiveTopicId` / `writeAnalyzerActiveTopicId` for Jataka Analyzer and `ejataka-muhurtha-active-event` persistence for Muhurtha Finder, and set first-visit defaults to `"preset"` (falling back to `"general"` if unavailable) across Jataka Analyzer, Muhurtha Finder, and Match Finder so user-selected topics stay active across reloads.


### 08:20 IST — [Added] Copy Profile Code & Import Profile Code in Profile Book (`ResearchProfilesTab`)
- **Files:** `apps/web/src/lib/remotePresets.ts`, `apps/web/src/components/ResearchProfilesTab.tsx`
- **Change:** Added `importUniversalProfileFromData` to auto-detect and import pasted Jataka Analyzer, Muhurtha Finder, or Match Finder Share Codes/JSONs, and added `Import Profile Code` (with `Validate & Download .json`) + per-card `Copy Code` buttons in `ResearchProfilesTab.tsx`.

### 08:15 IST — [Added] Research Profiles Tab in Profile Book (`Jataka Analyzer`, `Muhurtha Finder`, `Match Finder`)
- **Files:** `apps/web/src/lib/remotePresets.ts`, `apps/web/src/components/ResearchProfilesTab.tsx`, `apps/web/src/components/ProfilesPage.tsx`, `apps/web/src/styles/profiles.css`
- **Change:** Added `importUniversalProfileFromUrl` (auto-detecting Jataka Analyzer, Muhurtha Finder, and Match Finder JSONs), created `ResearchProfilesTab.tsx` with module filters, search, universal URL import, cross-module `Sync All`, `Open` in tool, `Share`, `Sync`, `Copy to`, `Export`, and `Delete`, and integrated `Birth Profiles` / `Research Profiles` tabs into `ProfilesPage.tsx`.

### 08:00 IST — [Modified] Helpful Cross-Module Error Messages on Profile URL Import
- **Files:** `apps/web/src/lib/remotePresets.ts`
- **Change:** Added `detectProfileModuleName` and `profileMismatchError` so importing a Jataka Analyzer, Muhurtha Finder, or Match Finder profile URL into the wrong module tells the user exactly which module the profile belongs to.

### 07:56 IST — [Added] Bring Full Profile Management Parity to Match Finder & Muhurtha Finder
- **Files:** `apps/web/src/lib/matchConditions.ts`, `apps/web/src/lib/remotePresets.ts`, `apps/web/src/components/FinderProfileManager.tsx`, `apps/web/src/components/SunriseMuhurthaFinder.tsx`, `apps/web/src/components/MatchFinderProfileManager.tsx`, `apps/web/src/components/MatchFinderPage.tsx`
- **Change:** Added `importMuhurthaProfileFromUrl`, `syncAllMuhurthaProfiles`, `importMatchProfileFromUrl`, and `syncAllMatchProfiles` (supporting both GitHub and Google Drive URLs), wired `Copy to`, `Import URL (GitHub / GDrive)`, `Sync All`, `Share` link, `GDrive`/`GitHub` badges, `Author`/`Notes` metadata editing, Preset lock, and `?profileUrl=` Topic/Event Picker modals across both Muhurtha Finder and Match Finder.

### 07:38 IST — [Added] Student-Friendly Profile Management Enhancements (All-Topic Sync, Copy to Topic, Metadata & GDrive Tip)
- **Files:** `apps/web/src/lib/sunriseFinderConditions.ts`, `apps/web/src/lib/remotePresets.ts`, `apps/web/src/components/FinderProfileManager.tsx`, `apps/web/src/components/JatakaAnalyzerPage.tsx`, `apps/web/src/styles/jatakaAnalyzer.css`
- **Change:** Expanded `syncAllGithubProfiles` to sync linked GitHub/Google Drive profiles across all topics (including custom topics), updated `FinderProfileManager` labels to `Import URL (GitHub / GDrive)` and `Sync All` with a Google Drive sharing tip, added optional `author`/`description`/`updatedAt` metadata display on profiles, and added an inline `Copy` to another topic action (allowing students to copy locked `Preset` profiles into `General` or custom topics).

### 07:32 IST — [Modified] Show `GDrive` Badge for Google Drive Imported Profiles
- **Files:** `apps/web/src/lib/sunriseFinderConditions.ts`, `apps/web/src/lib/remotePresets.ts`, `apps/web/src/components/FinderProfileManager.tsx`
- **Change:** Added `"gdrive"` to `FinderProfile.sourceKind` and updated `FinderProfileManager` to display a `GDrive` badge and Google Drive sync labels for Drive-imported profiles.

### 07:28 IST — [Added] Google Drive Public Profile URL Import via Cloudflare Pages Function
- **Files:** `functions/api/fetch-profile.js`, `apps/web/functions/api/fetch-profile.js`, `apps/web/vite.config.ts`, `apps/web/src/lib/remotePresets.ts`
- **Change:** Added a `/api/fetch-profile?id=<driveFileId>` Cloudflare Pages Function (and matching Vite dev middleware) to proxy public Google Drive `"Anyone with the link"` `.json` profile URLs without browser CORS errors, and updated `remotePresets.ts` (`extractGoogleDriveFileId`, `normalizeGithubRawUrl`, `importJatakaProfileFromUrl`) to support Google Drive links seamlessly.

### 06:24 IST — [Added] Topic Picker Dialog for Shared `?profileUrl=` Links & Share Link Button
- **Files:** `apps/web/src/App.tsx`, `apps/web/src/components/JatakaAnalyzerPage.tsx`, `apps/web/src/components/FinderProfileManager.tsx`
- **Change:** Routed `?profileUrl=` URLs directly to `jataka-analyzer` in `App.tsx`, replaced silent `"preset"` import on `?profileUrl=` with an interactive Topic Picker modal (supporting existing non-preset topics or creating a new topic), and added a `Share` link button for GitHub-linked profiles in `FinderProfileManager.tsx`.

### 06:02 IST — [Modified] Default Jataka Analyzer Topic to Preset
- **Files:** `apps/web/src/components/JatakaAnalyzerPage.tsx`
- **Change:** Changed the initial and fallback topic on `JatakaAnalyzerPage` from `"general"` to `"preset"`, so opening the Jataka Analyzer page opens the Preset topic by default.

## 2026-12-09

### 21:35 IST — [Modified] Practical Dasha Timing Badges (Age 12–60, Active/Next MD–AD–PD, Skip Transit Cards)
- **Files:** `apps/web/src/lib/yogaInteractiveHelpers.ts`, `apps/web/src/components/JatakaAnalyzerPage.tsx`
- **Change:** Updated `getCardDashaTimingText` to prioritize the active MD/AD/PD at `analysisDate`, otherwise fall back to the next upcoming MD, AD, or PD within Age 12–60, and skip Dasha timing badges on Transit/Gochara cards.


### 21:02 IST — [Added] GitHub Profile Sync (`↻ Sync`), `GitHub` Badges & Share Profile URL (`?profileUrl=...`)
- **Files:** `apps/web/src/lib/sunriseFinderConditions.ts`, `apps/web/src/lib/remotePresets.ts`, `apps/web/src/components/FinderProfileManager.tsx`, `apps/web/src/components/JatakaAnalyzerPage.tsx`, `apps/web/src/styles/jatakaAnalyzer.css`
- **Change:** Added `sourceUrl` / `sourceKind` tracking on `FinderProfile`, `importJatakaProfileFromUrl` & `syncAllGithubProfiles` in `remotePresets.ts`, `GitHub` badges + per-profile `↻ Sync` / `🔗 Share` buttons and `🔗 Import GitHub URL` in `FinderProfileManager`, a one-click `↻ Sync` button on `JatakaAnalyzerPage`, and automatic `?profileUrl=...` import on page load.

### 20:22 IST — [Added] Interactive Teaching Features in Jataka Analyzer (Click-to-Highlight, What-If Shifter & Dasha Timing Badges)
- **Files:** `apps/web/src/lib/yogaInteractiveHelpers.ts`, `apps/web/src/components/SouthIndianKundali.tsx`, `apps/web/src/components/JatakaAnalyzerPage.tsx`, `apps/web/src/styles/jatakaAnalyzer.css`
- **Change:** Implemented (1) Click-to-Highlight on the D1 Kundali chart when selecting any Yoga/Condition card, (2) a non-destructive What-If Planet & Lagna Shifter sandbox (`🧪 What-If Shifter`) for real-time PASS/FAIL exploration, and (3) Mahadasha timing badges (`⏱ MD: ...`) on condition cards showing when the involved planets' dashas operate.

### 11:54 IST — [Added] Pratyantardasha Commands (`PD`, `MD <Graha> [AD] <Graha>`) in AstroTerminal
- **Files:** `apps/web/src/components/AstroTerminal.tsx`, `apps/web/src/lib/terminalCommandGuide.ts`
- **Change:** Added `PD` / `pratyantara` (supporting `PD`, `PD <AD>`, `PD <MD> <AD>`) and `MD <MD> [AD] <AD>` commands in AstroTerminal to display all 9 Pratyantardashas with start/end dates and an active indicator, plus updated help & command guide entries.

### 11:27 IST — [Added] Vedha & Vama Vedha (Vipareeta Vedha) Support in Jataka Analyzer & Gochara Profiles
- **Files:** `apps/web/src/lib/jatakaAnalyzer.ts`, `apps/web/src/lib/sunriseCustomRules.ts`, `gochara.json`, `gochara_kn.json`
- **Change:** Added `classical:transit:vedha:<Planet>` evaluation and live Vedha/Vama Vedha annotations on `xchart:T1:D1:from-ch:<Planet>` results in `jatakaAnalyzer.ts` (using `calculateVedha` with Sun-Saturn & Moon-Mercury exceptions), formatted labels in `sunriseCustomRules.ts`, and added 18 Vedha & Vama Vedha rules to `gochara.json` and `gochara_kn.json` (126 rules total).


## 2026-12-08

### 13:06 IST — [Added] Polarity-Based Outcome Colors (`Favourable` / `Challenging` / `Neutral` / Unset Ash) for Jataka Analyzer
- **Files:** `apps/web/src/lib/jatakaExtendedConditions.ts`, `apps/web/src/components/JatakaAnalyzerPage.tsx`, `apps/web/src/styles/jatakaAnalyzer.css`, `enemies_profile.json`
- **Change:** Added optional `polarity` (`"favourable" | "challenging" | "neutral"`) to `resultCardMeta` and the Card Meta editor; colored `PASS`/`FAIL` badges and card borders by astrological outcome (Green = Favourable / No Affliction, Red = Challenging, Yellow = Neutral, Ash background with existing text color = Unset) and populated `polarity` across all 99 rules in `enemies_profile.json`.


## 2026-12-07


### 16:12 IST — [Added] Paste, Auto-Clean, Validate & Download `.json` in Profile Managers
- **Files:** `apps/web/src/lib/profileImportParser.ts`, `apps/web/src/components/FinderProfileManager.tsx`, `apps/web/src/components/MatchFinderProfileManager.tsx`
- **Change:** Extracted shared `parseProfileImportText` (auto-stripping markdown fences, surrounding prose, BOM, and trailing commas) and `downloadProfileJsonFile`; added `Validate & Download .json` alongside `Import Pasted Code` in both `FinderProfileManager` (Jataka-Analyzer & Muhurtha-Finder) and `MatchFinderProfileManager` (replacing `window.prompt` with an inline paste box).

### 16:02 IST — [Added] `NotebookLM/` FAQ, Troubleshooting & Sample Preset Profiles Guides
- **Files:** `NotebookLM/04_FAQ_And_Troubleshooting_Guide.md`, `NotebookLM/05_Sample_Preset_Profiles_Library.md`
- **Change:** Added common custom-rule troubleshooting, backup/Drive sync & AI Copy workflows, and ready-to-import JSON preset examples for Jataka-Analyzer, Match-Finder, and Muhurtha-Finder.

### 15:52 IST — [Added] `NotebookLM/` Documentation Suite (App User Guide, Custom Rules & Profile Schemas, AstroTerminal Guide)
- **Files:** `NotebookLM/01_eJataka_Complete_App_User_Guide.md`, `NotebookLM/02_Custom_Conditions_And_Special_Rules_Guide.md`, `NotebookLM/03_AstroTerminal_Commands_Guide.md`
- **Change:** Created the `NotebookLM/` directory in the repository root with 3 structured Markdown guides covering every page and step-by-step workflow in e-Jataka/e-PATA, custom condition syntax, special conditions, Jataka-Analyzer/Match-Finder/Muhurtha-Finder profile JSON schemas, and all AstroTerminal CLI commands.


### 15:12 IST — [Added] "AI Copy" Chart Summary in Jataka Page & Smart NotebookLM Study Prompts in Lessons Player
- **Files:** `apps/web/src/lib/chartAiSummary.ts`, `apps/web/src/components/JatakaPage.tsx`, `apps/web/src/components/EpataPage.tsx`, `apps/web/src/styles/epata.css`
- **Change:** Added an `AI Copy` button to `JatakaPage` that formats Lagna, Panchanga, D1/D9 planetary positions, and active Vimshottari Dasha into a structured text summary for pasting into NotebookLM; added 4 one-click copyable NotebookLM Study Prompts (Key Rules, Horoscope Examples, 5-Question Quiz, Common Mistakes) in the `EpataPage` video player modal.

### 14:38 IST — [Modified] Populated Topic-Wise `notebookUrl` for All 75 `JYOTISHA(ಕನ್ನಡ)-2025` Lessons
- **Files:** `lessons.json`
- **Change:** Imported all 75 topic-wise NotebookLM URLs from `KA_NotebookLM_Urls.csv` into `lessons.json` (with `?authuser=3` automatically stripped).

### 13:25 IST — [Modified] Switched `epata-notes` Fallback & Sample URLs to GitHub Pages (`https://vaiswanara.github.io/epata-notes`)
- **Files:** `apps/web/src/lib/epata.ts`, `apps/web/src/components/EpataPage.tsx`, `lessons.json`, `apps/web/public/lessons.json`, `apps/web/src/data/lessons.json`
- **Change:** Replaced `https://epata-notes.pages.dev` fallback and `KA01` DOCX/resource URLs with `https://vaiswanara.github.io/epata-notes` for direct GitHub Pages hosting.

### 13:05 IST — [Added] NotebookLM Link in Lesson Share / Resources Modal
- **Files:** `apps/web/src/components/EpataPage.tsx`
- **Change:** Added `NotebookLM` (`notebookUrl`) to the Lesson Share / Links modal alongside DOCX, PDF, Web Resource, and YouTube.

### 12:08 IST — [Added] Remote Page Visibility Control (`General` Tab in `epata-admin.html`) & AI Notebooks Icon Fix
- **Files:** `apps/web/src/styles/homePage.css`, `apps/web/src/lib/pageVisibility.ts`, `apps/web/src/lib/config.ts`, `apps/web/src/App.tsx`, `apps/web/src/components/HomePage.tsx`, `apps/web/src/components/Sidebar.tsx`, `apps/web/src/components/BottomStatusBar.tsx`, `general.json`, `apps/web/public/general.json`, `apps/web/src/data/general.json`, `epata-admin.html`
- **Change:** Fixed the AI Notebooks home icon gradient background in `homePage.css`; added remote `general.json` page visibility control (`usePageVisibility` with `cache: "no-store"` refresh on launch/focus) so disabled pages are hidden across Home, Sidebar, Bottom Bar, and direct URLs on all user devices; added the `⚙️ General` tab to `epata-admin.html`.

### 10:05 IST — [Added] `epata-data` Research Case-Study Packs for Dasha + Gochara Event Backtester
- **Files:** `apps/web/src/lib/caseStudyPacks.ts`, `apps/web/src/lib/remotePresets.ts`, `apps/web/src/components/DashaGocharaLab.tsx`, `apps/web/src/components/EventBacktester.tsx`, `apps/web/src/styles/dashaGocharaLab.css`, `epata-data/.github/workflows/build-presets-index.yml`, `epata-data/Case-Studies/Preset/General/Career_And_Marriage_Case_Study.json`, `epata-data/Case-Studies/Preset/Health/Illness_And_Recovery_Case_Study.json`
- **Change:** Added `case-studies` remote preset module support in `epata-data` and `remotePresets.ts`, bundled two built-in anonymized Case-Study Packs (Career & Marriage, Health & Recovery), and added 1-click Case-Study Pack loading with Study Guide notes in `DashaGocharaLab` and `EventBacktester`.

### 09:55 IST — [Added] Planet Placement Finder Motion, Combustion & Planetary Aspect Filters
- **Files:** `apps/web/src/lib/planetPlacementSearch.ts`, `apps/web/src/components/PlanetPlacementTool.tsx`, `apps/web/src/components/PlacementResearchResults.tsx`, `apps/web/src/styles/research.css`
- **Change:** Extended Planet Placement Finder with Retrograde/Direct/Combust/Non-Combust motion filters and Conjunction/7th Opposition/Vedic Aspect mutual yoga filters, complete with cumulative filter stage summaries and removable filter chips.

### 09:45 IST — [Added] Divisional Charts (D1–D60) Batch Cross-Research & Quick Varga Custom Rule Templates
- **Files:** `apps/web/src/lib/vargaBatchResearch.ts`, `apps/web/src/components/JatakaAnalyzerPage.tsx`, `apps/web/src/components/FinderCustomRuleSettings.tsx`, `apps/web/src/styles/jatakaAnalyzer.css`
- **Change:** Upgraded Jataka Analyzer's Batch Compare modal into a Divisional Charts Cross-Research tool supporting D1–D60 selection (D7, D9, D10, D12, etc.), focus-planet Kendra/Trikona/Dusthana/Vargottama/House filtering, Varga Lagna & Vargottama columns, and CSV export; added D9/D10/D7/D12 quick templates in Custom Conditions.

### 09:35 IST — [Added] Event Backtester Pattern Detection, Dasha Gochara, Confluence & Case Study Export
- **Files:** `apps/web/src/lib/eventBacktester.ts`, `apps/web/src/components/EventBacktester.tsx`, `apps/web/src/styles/dashaGocharaLab.css`
- **Change:** Added automatic Dasha–Bhava/Karaka link detection, Double Transit detection on category target houses, Mahadasha/Antardasha Sandhi alerts, active Dasha lords' Gochara + D9 Vargottama/dignity, slow-planet transit-over-natal overlays, an Event Confluence Meter, and CSV/JSON export, JSON import, and print-ready report styling.

### 09:25 IST — [Modified] Event Backtester Pure English UI, Guru/Shani Bala & Single-Row Tabs
- **Files:** `apps/web/src/lib/eventBacktester.ts`, `apps/web/src/components/EventBacktester.tsx`, `apps/web/src/styles/dashaGocharaLab.css`
- **Change:** Removed Telugu labels for a pure English UI, added Guru Balam and Shani transit highlights (Sade Sati, Ashtama Shani, Ardhashtama Shani), clarified Transit vs. Natal Lagna house references, fixed `.dasha-lab-tabs` and `.backtester-view-modes` to stay on a single responsive row, and added category-color accents.

### 09:05 IST — [Added] Dasha + Gochara Event Backtester 
- **Files:** `apps/web/src/lib/eventBacktester.ts`, `apps/web/src/components/EventBacktester.tsx`, `apps/web/src/components/DashaGocharaLab.tsx`, `apps/web/src/styles/dashaGocharaLab.css`
- **Change:** Added an Event Backtester tab in `DashaGocharaLab` where students can enter key life event dates (Marriage, Career, Illness, Recovery, etc.) and inspect active Mahadasha/Antardasha/Pratyantardasha, Guru/Shani/Rahu/Ketu Gochara positions with Vedha, Ashtakavarga (BAV & SAV) bindus, and Tarabalam/Chandrabala in a chronological timeline and side-by-side comparison table.

## 2026-12-06

### 22:30 IST — [Added] Auto-Detect IANA Time Zone From Coordinates in Map Location Modal
- **Files:** `apps/web/src/lib/timezoneLookup.ts`, `apps/web/src/components/MapLocationModal.tsx`, `apps/web/package.json`
- **Change:** Added offline coordinate-to-IANA timezone lookup via `@photostructure/tz-lookup` (`detectTimeZone()`). Map search results now display and automatically apply the detected IANA time zone (e.g., `America/Chicago`, `America/Los_Angeles`) on selection, and manual latitude/longitude edits auto-update the time zone dropdown unless manually overridden, ensuring accurate DST handling for USA and international locations.

### 22:10 IST — [Fixed] Allow Disabling Custom Conditions Without Deleting in Jataka Analyzer
- **File:** `apps/web/src/components/JatakaAnalyzerPage.tsx`
- **Change:** Passed `selectedRuleIds` (backed by `overrides.customRuleIds`) and `onChangeSelectedRuleIds` to `FinderCustomRuleSettings` so unchecking a custom condition in the inline panel or modal disables it for the active profile instead of being reverted by `mergeAnalyzerRulesForProfile()`.

### 21:51 IST — [Fixed] Preserve `sourceEvent` for Remote Muhurtha Finder Presets (`Upanayana`, `Gruhapravesha`, `Gruhaarambha`, `Marriage`)
- **Files:** `apps/web/src/lib/sunriseFinderConditions.ts`, `apps/web/src/lib/remotePresets.ts`, `apps/web/src/components/SunriseMuhurthaFinder.tsx`
- **Change:** Saved `sourceEvent` on synced `FinderProfile` entries and added `resolveProfileEvent()` (with `subCategory` fallback) so `Preset` profiles like `Upanayana`, `Gruhapravesha`, `Gruhaarambha`, and `Marriage` resolve their event-specific default rules (`emptyHouses`, `kendraShuddhi`, `guruBala`, `useSettingsDoshas`) instead of falling back to `General`.

### 21:45 IST — [Fixed] Isolate Muhurtha Finder Profile Overrides by `event:profileId`
- **File:** `apps/web/src/components/SunriseMuhurthaFinder.tsx`
- **Change:** Keyed `eventOverrides` strictly by `${eventType}:${profileId}` (loading all profiles per event on init and remote-preset sync) and removed the bare `[eventType]` fallback/overwrite that caused `Strict_Rules` and `Default` profiles to cross-contaminate each other's conditions.

### 15:36 IST — [Modified] Protect `Preset` Topic and Its Profiles From Deletion Across All 3 Modules
- **Files:** `apps/web/src/components/FinderEventManager.tsx`, `apps/web/src/components/MatchFinderProfileManager.tsx`, `apps/web/src/components/MatchFinderPage.tsx`
- **Change:** Disabled deletion of the `Preset` topic in Muhurtha Finder (`FinderEventManager`) and all profiles inside `Preset` in Match Finder (`MatchFinderProfileManager` / `MatchFinderPage`), matching the existing protection in Jataka Analyzer.

### 14:54 IST — [Modified] Standardize Muhurtha Finder & Match Finder Topics to `General`, `Preset`, `+ Manage`
- **Files:** `apps/web/src/lib/sunriseEventRules.ts`, `apps/web/src/lib/matchConditions.ts`, `apps/web/src/lib/remotePresets.ts`, `apps/web/src/components/SunriseMuhurthaFinder.tsx`
- **Change:** Removed legacy built-in Muhurtha Finder event categories from the Topic dropdown so both Muhurtha Finder and Match Finder show only `General`, `Preset`, and `+ Manage` (plus user custom topics); routed all remote `Muhurtha-Finder/Preset/` profiles into the `Preset` topic grouped by `<optgroup>` sub-categories.

### 14:47 IST — [Fixed] Support `muhurtha-single-profile` & Create `Preset` Topic in Match Finder Sync
- **Files:** `apps/web/src/lib/remotePresets.ts`, `apps/web/src/components/MatchFinderPage.tsx`
- **Change:** Added `muhurtha-single-profile` support in `applyMuhurthaFinderPreset()` so per-event `default.json` and named profiles (e.g., `Strict_Rules`) sync to their corresponding Muhurtha Finder event, and ensured Match Finder creates and refreshes the `Preset` topic when remote presets sync.

### 14:06 IST — [Modified] Redesign Presets Tab UI & Remove Duplicate Module Dropdown in `epata-admin.html`
- **File:** `epata-admin.html`
- **Change:** Removed the duplicate Module selector inside the upload card so the top Module dropdown drives both uploading and listing; styled the Presets editor card (3-column responsive grid) and preset rows (`.item-row` with `.preset-pill` badges and right-aligned action buttons).

### 13:59 IST — [Fixed] Always Load `Jataka-analyzer/Preset/` Profiles Under the `Preset` Topic
- **File:** `apps/web/src/lib/remotePresets.ts`
- **Change:** Updated `applyJatakaAnalyzerPreset()` so all remote `jataka-analyzer-single-profile` presets (even those originally exported from `general`) load under the `Preset` topic with their `subCategory` group and `"preset"` event scope on custom rules.

### 13:25 IST — [Modified] Filter & Sort Presets Strictly by Selected Module in `epata-admin.html`
- **File:** `epata-admin.html`
- **Change:** Synced the Module selector with the Presets list filter (defaulting to `Jataka Analyzer`) so only the selected module's profiles are displayed, and updated `▲` / `▼` sorting to swap within the same module.

### 13:04 IST — [Modified] Smart Sub-Category Picker, Display Name Editor & `<optgroup>` Profile Grouping
- **Files:** `epata-admin.html`, `apps/web/src/lib/sunriseFinderConditions.ts`, `apps/web/src/lib/matchConditions.ts`, `apps/web/src/lib/remotePresets.ts`, `apps/web/src/components/JatakaAnalyzerPage.tsx`, `apps/web/src/components/MatchFinderPage.tsx`
- **Change:** Replaced manual sub-category text input in `epata-admin.html` with a smart existing sub-category dropdown (`+ New Sub-category...`), Display Name editor, module auto-detection, and automatic move/cleanup on edit; grouped remote presets cleanly under `<optgroup>` headings in Jataka Analyzer and Match Finder dropdowns.

### 12:45 IST — [Added] Add Edit & Up/Down Sort Controls for Presets in `epata-admin.html`
- **Files:** `epata-admin.html`, `epata-data/.github/workflows/build-presets-index.yml`
- **Change:** Added `✏️ Edit` (loads existing preset JSON into the editor), `▲` / `▼` sort buttons, and `💾 Save Order` in the `🧩 Presets` tab of `epata-admin.html`, and updated the GitHub Action to preserve custom preset ordering.

### 12:38 IST — [Added] Add Presets Management & GitHub Push Tab to `epata-admin.html`
- **File:** `epata-admin.html`
- **Change:** Added a `🧩 Presets` tab to `epata-admin.html` supporting uploading/updating and deleting `.json` preset files directly in `Jataka-analyzer/Preset/`, `Muhurtha-Finder/Preset/`, and `Match-Finder/Preset/` (with sub-category folders) via GitHub API or Local Folder mode.

### 12:28 IST — [Fixed] Replace Stale Seeded Jataka Analyzer Presets When GitHub Presets Are Active
- **File:** `apps/web/src/lib/remotePresets.ts`
- **Change:** Automatically pruned old built-in/seeded `preset-*` profiles from `Jataka Analyzer` topics once remote presets from `epata-data` are synced, keeping only the GitHub presets and user-created custom profiles.

### 12:25 IST — [Fixed] Support Single-Profile Export Format (`jataka-analyzer-single-profile`) in Remote Presets Sync
- **File:** `apps/web/src/lib/remotePresets.ts`
- **Change:** Updated `applyJatakaAnalyzerPreset()` to handle `jataka-analyzer-single-profile` JSON files exported from Jataka Analyzer alongside full-backup JSON files.

### 12:18 IST — [Added] Connect Jataka Analyzer Topics, Profiles & Custom Rules to Remote Presets Sync
- **Files:** `apps/web/src/lib/remotePresets.ts`, `apps/web/src/components/JatakaAnalyzerPage.tsx`
- **Change:** Updated `applyJatakaAnalyzerPreset()` to merge remote Jataka Analyzer topics, profiles, conditions, and custom rules into local storage without overwriting user-created custom items, and added a live sync listener in `JatakaAnalyzerPage`.

### 12:04 IST — [Added] Add Remote Presets Auto-Sync from `epata-data/presets-index.json`
- **Files:** `apps/web/src/lib/config.ts`, `apps/web/src/lib/remotePresets.ts`, `apps/web/src/App.tsx`, `apps/web/src/components/MatchFinderPage.tsx`, `apps/web/src/components/SunriseMuhurthaFinder.tsx`
- **Change:** Added background sync from `https://vaiswanara.github.io/epata-data/presets-index.json` using SHA-256 hash diffing so updated `default.json` and sub-category preset files automatically update for both new and existing users without overwriting user custom profiles.

### 11:36 IST — [Modified] Update Default Match Finder Profile & Muhurtha Finder Event Conditions
- **Files:** `apps/web/src/lib/matchConditions.ts`, `apps/web/src/lib/sunriseFinderConditions.ts`, `apps/web/src/components/SunriseMuhurthaFinder.tsx`
- **Change:** Updated the default Match Finder profile (Ashtakuta-only enabled Kutas, Kuja houses `[2, 4, 7, 8, 12]` with Venus disabled, and Lagna Lord Maitri/Relation disabled) and added per-event default condition overrides for Muhurtha Finder (`general`, `marriage`, `upanayana`, `grihaPravesha`, `grihaArambha`).

### 11:13 IST — [Modified] Update Vashya Kuta with Half-Sign Moon Degree Classification & Directional Lookup Table
- **Files:** `apps/web/src/lib/ashtakuta.ts`, `apps/web/src/lib/matchConditions.ts`, `apps/web/src/components/MarriageMatchingPage.tsx`, `apps/web/src/lib/matrimonyBook.ts`, `apps/web/src/components/AstroTerminal.tsx`, `apps/web/tests/vashyaKuta.test.mjs`
- **Change:** Classified Dhanu (`[0°, 15°)` Manava, `[15°, 30°)` Chatushpada) and Makara (`[0°, 15°)` Chatushpada, `[15°, 30°)` Jalachara) using sidereal Moon degree with sign-only fallback, replaced conditional Vashya scoring with the exact directional 5×5 lookup table, and passed Moon degrees across Match Finder and Ashtakuta callers.

### 10:45 IST — [Fixed] Update Jyeshtha Nakshatra Yoni to Deer in Ashtakuta Yoni Kuta
- **File:** `apps/web/src/lib/ashtakuta.ts`
- **Change:** Updated `NAKSHATRA_YONIS[17]` (Jyeshtha) from `Tiger` to `Deer` so both Anuradha and Jyeshtha map to `Deer` in Yoni Kuta.

### 10:38 IST — [Added] Add "What's New" Icon to e-Jataka & e-PATA Home Screen
- **Files:** `apps/web/src/components/HomePage.tsx`, `apps/web/src/styles/homePage.css`, `apps/web/src/App.tsx`
- **Change:** Added the `What's New` icon with an unread `New` badge to the shared tools grid on the Home screen so it appears in both e-Jataka and e-PATA views and opens the updates popup directly.

### 10:33 IST — [Added] Add Student-Friendly "What's New" Changelog Popup in Sidebar
- **Files:** `apps/web/vite.config.ts`, `apps/web/src/vite-env.d.ts`, `apps/web/src/lib/changelog.ts`, `apps/web/src/components/WhatsNewModal.tsx`, `apps/web/src/styles/whatsNewModal.css`, `apps/web/src/components/Sidebar.tsx`, `apps/web/src/App.tsx`
- **Change:** Added a `What's New` button next to `Messages` and `Settings` (visible in both e-Jataka and e-PATA) with an unread `New` badge that opens a responsive, scrollable popup displaying recent updates by date, time, category, and summary without internal file paths.

### 10:12 IST — [Modified] Reorganize Muhurtha Finder Form Layout and Format Result Dates/Maasa Counts
- **Files:** `apps/web/src/components/SunriseMuhurthaFinder.tsx`, `apps/web/src/styles/sunriseMuhurtha.css`
- **Change:** Formatted search result dates as `D-MMM-YYYY Weekday` (e.g. `6-Dec-2026 Sunday`) and added matched date counts to Maasa headings (`Kartika Maasa (N)`). Reorganized the desktop/mobile form into clean responsive rows (Person 1 Nakshatra/Pada/Lagna, optional Person 2 row, From/To Date & Time with non-cropping time inputs, and Saved Searches/Maasa/Event Location/Find Dates).

### 09:35 IST — [Fixed] Fix Planet Placement Finder Full-Width & Responsive Layout
- **Files:** `apps/web/src/styles/research.css`, `apps/web/src/styles/planetPlacementGraph.css`
- **Change:** Raised `.research-page .research-form` specificity so `.tools-form` (`max-width: 40rem`) no longer overrides it on production CSS bundle order, refined `@container research` breakpoints for filters and workspace across desktop and mobile, and prevented planet selector buttons from breaking mid-word.

### 07:22 IST — [Added] Add `← Matrimony Book` Return Button in Marriage Matching Header
- **Files:** `apps/web/src/App.tsx`, `apps/web/src/components/MarriageMatchingPage.tsx`, `apps/web/src/styles/jataka.css`
- **Change:** Tracked navigation from `MatrimonyBookPage` (`Full Match ↗`) to `MarriageMatchingPage` and rendered a `← Matrimony Book` button in the Marriage Matching top action bar to return directly to Matrimony Book and clear temporary match URL parameters.

### 07:16 IST — [Fixed] Unswap Bride and Groom Tara Kuta Values in Ashtakuta Calculation
- **File:** `apps/web/src/lib/ashtakuta.ts`
- **Change:** Fixed `brideTaraName` and `groomTaraName` (and `bGood`/`gGood`) in `calculateAshtakuta()` so the Bride column displays `taraFromBride` (Bride-to-Groom count) and the Groom column displays `taraFromGroom` (Groom-to-Bride count) instead of being swapped.

### 06:33 IST — [Added] Add `Maps` Button and Custom City Picker to Settings Default City
- **Files:** `apps/web/src/components/SettingsPage.tsx`, `apps/web/src/styles.css`
- **Change:** Added a compact `📍 Maps` button next to the `Default city` dropdown in Settings (`General` tab) that opens `MapLocationModal` (OpenStreetMap search & manual coordinate entry) and sets the selected custom city/village as `defaultCityKey`.

## 2026-12-05

### 19:55 IST — [Fixed] Ensure `Ashtama Lagna Dosham` Appears in Marriage Search Results (`doshaChecks`)
- **File:** `apps/web/src/lib/sunriseFinderConditions.ts`
- **Change:** Added `DEFAULT_MUHURTHA_PREFERENCES[key]` fallback in `resolveFinderConditions()` so `ashtamaLagnaDoshamu` is enabled by default for `2. Marriage` and displayed as `Ashtama Lagna Dosham clear` in `Matched Conditions` even when loaded from older settings/state.

### 19:18 IST — [Modified] Document Muhurtha Finder Ashtama Lagna Dosham Custom Condition in `Custom_Code_Syntax.md`
- **File:** `Custom_Code_Syntax.md`
- **Change:** Added Section 6 documenting how to configure `Ashtama Lagna Dosham` in Muhurtha Finder using `Person 1/2 Muhurtha Lagna from Janma Lagna` (`muhurthaLagnaFromJanma:1`, `muhurthaLagnaFromJanma:2`) along with the UI steps and JSON example.

### 19:03 IST — [Added] Add Ashtama Lagna Dosham and Janma Lagna Inputs to Muhurtha Finder
- **Files:** `apps/web/src/lib/bala.ts`, `apps/web/src/lib/settings.ts`, `apps/web/src/lib/sunriseFinderConditions.ts`, `apps/web/src/lib/sunriseLagna.ts`, `apps/web/src/lib/sunriseMuhurtha.ts`, `apps/web/src/lib/sunriseCustomRules.ts`, `apps/web/src/lib/sunriseSavedSearches.ts`, `apps/web/src/components/SunriseMuhurthaFinder.tsx`, `apps/web/src/styles/sunriseMuhurtha.css`, `apps/web/tests/sunriseMuhurtha.test.mjs`
- **Change:** Added `Janma Lagna` inputs for Person 1 and Person 2, added `Ashtama Lagna Dosham` under `Lagna Doshas` (evaluated exclusively for `2. Marriage` when Muhurtha Lagna is 8th from either person's Janma Lagna), and exposed `janmaLagna` and `muhurthaLagnaFromJanma` fields in Custom Conditions.

### 13:18 IST — [Modified] Show Counts on Filter Tabs, Remove Percentage Pill, and Add `A-`/`A+` Card Font Controls
- **Files:** `apps/web/src/components/JatakaAnalyzerPage.tsx`, `apps/web/src/styles/jatakaAnalyzer.css`
- **Change:** Moved pass/fail counts directly onto the `Passed (N)` and `Failed (N)` filter tabs, removed the redundant `Passed`, `Failed`, and `%` score pills from the Analysis Results header, and added persistent `A-` / `A+` buttons before `Inline Conditions` to scale result card text size (`0.8x`–`1.6x`).

### 13:12 IST — [Modified] Align Action Buttons Uniformly in Manage Profiles Dialog
- **File:** `apps/web/src/styles/sunriseMuhurtha.css`
- **Change:** Widened `.finder-saved-dialog` (`54rem`), gave the profile label column `flex: 1 1 0`, and kept `.finder-saved-list .finder-save-toolbar` non-wrapping (`flex-shrink: 0; flex-wrap: nowrap`) so `Use`, `Up`, `Down`, `Export`, `Edit`, and `Delete` align uniformly across every row.

### 13:05 IST — [Fixed] Prevent Invalid Imported Clauses From Wiping Custom Rules on Reload
- **Files:** `apps/web/src/lib/jatakaAnalyzer.ts`, `apps/web/src/components/JatakaAnalyzerPage.tsx`, `Jataka_Analyzer_AI_Reference.md`
- **Change:** Updated `readAnalyzerCustomRules()` to filter valid rules individually instead of discarding the entire `customRules` store if one rule has an unsupported field, added upfront `isCustomRuleList` validation with clear error messages in `restoreAnalyzerProfileBackup()`, and corrected `Jataka_Analyzer_AI_Reference.md` (`bhava:aspect` only supports `Sun`..`Saturn`, and `bhava:empty` replaces `bhava:shuddhi:*`).

### 12:15 IST — [Modified] Auto-Extract Clean JSON in Profile Import (`FinderProfileManager`)
- **Files:** `apps/web/src/components/FinderProfileManager.tsx`, `Jataka_Analyzer_AI_Reference.md`
- **Change:** Added `parseProfileImportText()` to automatically strip markdown code fences (` ```json `) and surrounding prose/partial retries when importing profiles via paste or file upload, and updated `Jataka_Analyzer_AI_Reference.md` prompt to forbid citation brackets inside JSON.

### 10:50 IST — [Modified] Cross-Reference AI Profile & Explanation Docs in `Custom_Code_Syntax.md`
- **File:** `Custom_Code_Syntax.md`
- **Change:** Added Section 5 linking to `Jataka_Analyzer_AI_Reference.md` for JSON profile generation with section headers (`resultHeaders`/`resultOrder`), shloka references (`reference`), and horoscope effect explanations (`explanation`).

### 10:47 IST — [Added] Support Optional Horoscope Effect Explanation (`explanation`) on Result Cards
- **Files:** `apps/web/src/lib/jatakaExtendedConditions.ts`, `apps/web/src/components/JatakaAnalyzerPage.tsx`, `apps/web/src/styles/jatakaAnalyzer.css`, `Jataka_Analyzer_AI_Reference.md`
- **Change:** Added an optional `explanation` field to `resultCardMeta` (editable in the card edit modal, displayed in a distinct green callout on result cards, included in Copy Summary, and documented in `Jataka_Analyzer_AI_Reference.md` for AI-generated profiles).

### 10:23 IST — [Modified] Add Section Headers & Ordering Support to AI Reference Guide
- **File:** `Jataka_Analyzer_AI_Reference.md`
- **Change:** Documented `conditions.resultHeaders` (`header:<id>`, `title`, `level`, `reference`) and `conditions.resultOrder` in Section 5 and updated the Gemini/ChatGPT prompt template and JSON example so generated profiles automatically include topic-appropriate section headers.

---

## 2026-12-04

### 18:45 IST — [Modified] Add Classical Shloka Reference Instructions to AI Reference Guide
- **File:** `Jataka_Analyzer_AI_Reference.md`
- **Change:** Updated the Gemini/ChatGPT prompt template and JSON example to include `conditions.resultCardMeta["custom-<ruleId>"].reference` for verified classical shloka/grantha citations (only when authentic).

### 18:38 IST — [Fixed] Support Multi-Line JSON Paste in Import Profile Code
- **File:** `apps/web/src/components/FinderProfileManager.tsx`
- **Change:** Replaced the single-line `window.prompt()` in `Import Profile Code` with an inline multi-line `<textarea>` so multi-line JSON generated by AI tools is not truncated on paste.

### 18:33 IST — [Fixed] Accept `"jataka-analyzer-profile"` Type on Profile Import
- **Files:** `apps/web/src/components/JatakaAnalyzerPage.tsx`, `Jataka_Analyzer_AI_Reference.md`
- **Change:** Updated `restoreAnalyzerProfileBackup()` to accept `"jataka-analyzer-profile"` in addition to `"jataka-analyzer-single-profile"`, and aligned `Jataka_Analyzer_AI_Reference.md` with `"type": "jataka-analyzer-single-profile"`.

### 16:34 IST — [Added] Create AI Reference Guide for Jataka Analyzer Conditions
- **File:** `Jataka_Analyzer_AI_Reference.md`
- **Change:** Documented all Special Conditions (`ExtendedConditionFlags`), Ashtakavarga thresholds, Bhava Rules, Custom Rule fields (`dasha:*`, `classical:*`, `bhava:*`), chart keys, option values, and an importable Profile Backup JSON template for generating custom formulas with Google Gemini.

### 15:47 IST — [Modified] Prevent Deleting Profiles in the `"Preset"` Topic
- **Files:** `apps/web/src/components/FinderProfileManager.tsx`, `apps/web/src/components/JatakaAnalyzerPage.tsx`
- **Change:** Disabled the Delete button in `FinderProfileManager` when `event === "preset"` and guarded `deleteProfile()` in `JatakaAnalyzerPage` so profiles in the `"Preset"` topic cannot be deleted.

### 15:41 IST — [Fixed] Allow `"preset"` Event ID in `isSunriseEvent` Validation
- **Files:** `apps/web/src/lib/sunriseEventRules.ts`, `apps/web/src/lib/jatakaAnalyzer.ts`
- **Change:** Added `"preset"` to `SunriseEvent` and `isSunriseEvent()` so `isCustomRuleList()` accepts custom rules belonging to the `"Preset"` topic instead of rejecting the custom rules list, and bumped the preset migration key to `v4`.

### 15:36 IST — [Fixed] Parse `{ rules }` Format in Preset Migration (v3)
- **File:** `apps/web/src/lib/jatakaAnalyzer.ts`
- **Change:** Fixed `migrateLegacyPresetTopicsToPreset()` (`v3`) to read and write `ejataka-jataka-analyzer-custom-rules` in its `{ rules: [...] }` object format and run the custom-rules/conditions backfill even when the `"Preset"` topic was already created by `v1`.

### 15:32 IST — [Fixed] Ensure Preset Profile Conditions and Rules Migrate Cleanly
- **Files:** `apps/web/src/lib/jatakaAnalyzer.ts`, `apps/web/src/data/defaultJatakaAnalyzerBackup.json`
- **Change:** Updated `migrateLegacyPresetTopicsToPreset()` (`v2`) to backfill any missing `preset:*` custom rules and fallback conditions from `defaultJatakaAnalyzerBackup.json`, and set `customRuleIds: []` on `preset:preset-birth-time-check` so each Preset profile displays its exact conditions.

### 15:27 IST — [Modified] Move Jataka Analyzer Preset Topics into Protected "Preset" Topic
- **Files:** `apps/web/src/data/defaultJatakaAnalyzerBackup.json`, `apps/web/src/lib/jatakaAnalyzer.ts`, `apps/web/src/components/AnalyzerTopicManager.tsx`
- **Change:** Consolidated the preset topics (`1. Lagna`, `Birth_Time_Check`, `2. Vidya (Education)`, `3. Career`, `4. Vivaaha(Marriage)`, `5. Santhaana(Progeny)`) into profiles under a new `"Preset"` topic (`id: "preset"`), added automatic migration for existing browser storage, and disabled deleting the `"Preset"` topic in `AnalyzerTopicManager`.

### 07:27 IST — [Fixed] Preserve Custom Default Location in App Settings
- **File:** `apps/web/src/lib/settings.ts`
- **Change:** Updated `readAppSettings()` to validate `defaultCityKey` against `getAllCities()` (including custom Open Maps locations) instead of only the static `CITIES` list, preventing custom default locations from falling back to `"bengaluru"`.

---

## 2026-12-03

### 18:42 IST — [Modified] Use Real System Time for Transit Chart
- **File:** `apps/web/src/components/TransitView.tsx`
- **Change:** Updated `transitDateObj` to use the current real system time (`now.getHours()`, `now.getMinutes()`, `now.getSeconds()`, `now.getMilliseconds()`) instead of a hardcoded `12:00:00` (noon) when computing the Gochara (Transit) chart.
