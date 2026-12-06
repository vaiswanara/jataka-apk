# Project Changelog

> All notable feature additions, modifications, and bug fixes are logged here in **reverse chronological order (latest on top)**.

---

## 2026-12-06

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
