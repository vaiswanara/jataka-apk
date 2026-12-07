# AstroTerminal (SSH Terminal) — Complete Commands Guide

> **Purpose of this document:** Reference for all commands, flags, templates, and formula scripting in the **SSH Terminal** (`terminal`) page of **e-Jataka**.

---

## 1. Charts, Places & Profiles

* `chart [YYYY-MM-DD] [HH:mm[:ss]] [place]` *(aliases: `jataka`, `kundali`, `rasi`)*
  * Casts a Natal chart.
  * **Flags:** `--navamsha` / `--d9`, `--d<varga>` (e.g., `--d10`, `--d7`), `--deg` / `--degrees`
  * Example: `chart 1990-05-15 10:30 Hyderabad --d9 --deg`
* `tchart [YYYY-MM-DD] [HH:mm[:ss]] [place]` *(aliases: `transit`, `gochara`)* — Casts a Transit chart (same varga/degree flags).
* `pchart [place]` *(alias: `prashna`)* — Casts a Prashna (Horary) chart for right now.
* `place [name]` — Opens the Map Location selector modal.
* `cities [filter]` — Lists preset cities.
* `profiles` — Lists all saved birth profiles with index numbers.
* `load <number>` *(alias: `profile`)* — Activates a saved profile and displays its D1 chart.
* `save <name>` — Saves the last explicit `chart` draft as a new profile.
* `edit <number> <name|date|time|city|gender> <value>` — Edits a saved profile.
* `delete <number>` / `delete <number> --confirm` — Previews and deletes a saved profile.

---

## 2. Student Practice Commands

* `learn` — Prints student practice help.
* `practice <La Su Ch Ku Bu Gu Sk Sa Ra Ke>` — Creates a 10-Rashi manual practice chart (using Rashi numbers `1–12`).
* `bhava <1–12>` — Inspects occupants, aspects, and lord of a Bhava.
* `graha <planet>` — Inspects a Graha's placement, lordships, conjunctions, and aspects.
* `strength <1–12> <planet>` — Shows Bhava Bala, Karaka Bala, and Bhava Lord Bala.

---

## 3. Almanac, Matching & Dasha

* `match [p1] [p2]` *(aliases: `ashta_kuta`, `guna`)* — Runs Ashtakuta matching between two saved profile numbers/names.
* `panchang [YYYY-MM-DD|today] [city]` *(alias: `panchanga`)* — Prints Panchanga for the date and city.
* `muhurtha [YYYY-MM-DD|today] [city]` — Prints Muhurtha details.
* `finder [from] [to]` *(aliases: `find-muhurtha`, `mf`)*
  * **Flags:** `--from YYYY-MM-DD`, `--to YYYY-MM-DD`, `--event <type>`, `--city <city>`
* `planets [YYYY-MM-DD|today] [HH:mm]` *(alias: `grahas`)* — Prints planetary longitudes table.
* `dasha` *(alias: `vimshottari`)* — Prints 120-year Mahadasha schedule for the active profile.
* `MD <Graha>` — Prints Antardashas for a specific Mahadasha (e.g., `MD Venus`).
* `sav` *(alias: `ashtakavarga`)* — Prints 12-house Sarvashtakavarga bindus table.
* `yogas` *(alias: `yoga`)* — Scans D1 for classical Rajayogas, Pancha Mahapurusha, Parivartana, and Kuja Dosha.

---

## 4. Custom Formulas, Timing & Scripting

*(Note: `--date YYYY-MM-DD|DD-MM-YYYY` is supported across `check`, `rules`, `scan`, `where`, `compare`, `explain`, `if`, and direct formula input.)*

* `check <formula|template>` *(aliases: `rule`, `eval`)* — Evaluates a custom formula or template on the active chart. (Typing a valid formula or template key directly also auto-evaluates it.)
  * Example: `check Gu in H1 AND L10 is Strong`
* `rules [--passed|--pass|--failed|--fail] [--date ...] [filter]` — Evaluates saved Jataka Analyzer custom rules.
* `scan <formula|template> [--date ...]` *(aliases: `find`, `who`)* — Scans all saved profiles for matching charts.
  * Example: `scan gajakesari` or `scan L7 in H12`
* `when <formula|template> [--from YYYY-MM-DD] [--to YYYY-MM-DD]` — Finds future/past date windows where a transit/dasha formula passes (default 180 days, up to ~30 years).
  * Example: `when T.Gu in N.H5 --from 2026-01-01 --to 2027-12-31`
* `when-rule <saved-rule-name> [--from ...] [--to ...]` *(alias: `whenrule`)* — Finds date windows for a saved rule.
* `where <Planet|Lx|formula|template> [--date ...] [--transit|--prashna]` — Locates a planet (`Su`, `Ch`, `Ku`, `Bu`, `Gu`, `Sk`, `Sa`, `Ra`, `Ke`) or lord (`L1`–`L12`) across `D1, D2, D3, D4, D7, D9, D10, D12, D30, D60, T1, P1`, or scans a formula across `D1..D60` (default), `T1..T60` (`--transit`), or `P1..P60` (`--prashna`).
* `templates [key]` *(alias: `template`)* — Lists or inspects built-in formula templates:
  * **Transit:** `gurubalam` (`guru`), `tarabala`, `shubha-day`, `guru-tara`
  * **Inauspicious:** `sadesati`, `ashtama`, `ardhashtama`, `dusthana`
  * **Life Events:** `vivaha`, `career`, `santana`, `dhana`, `health`, `property`, `foreign`, `education`, `lagna-strong`, `dharma-karma`
* `save-rule <Name> | <Formula> [| Note]` *(alias: `saverule`)* — Saves a formula directly into Jataka Analyzer custom rules.
* `compare <profile1> <profile2> <formula|rules> [--date ...]` — Compares two profiles side-by-side.
* `explain <formula|template> [--date ...]` *(alias: `why`)* — Evaluates a formula and prints Lagna, Dasha, House Lord, and SAV facts explaining why it passed or failed.
* `if (<cond>) then <"message"|(command)> [elif (<cond>) then ...] [else <"message"|(command)>] [--date ...]` — Conditional scripting (supports up to 3 levels of nesting).
  * Example: `if (MD in Gu AND T.Gu in N.H5) then "Favorable Guru period" else "Check transit"`
* `tara [YYYY-MM-DD]` *(alias: `tarabala`)* — Shows Tara Bala, Chandra Bala, and Panchanga.
* `timeline [years] [--from YYYY-MM-DD]` — 1–30 year (default 10) Guru Balam, Shani transits, and MD/AD timeline.
* `what [YYYY-MM-DD]` — Daily snapshot (MD/AD/PD, Guru Balam, Shani transits, 6-8-12 Dasha, Tara/Chandra Bala, Panchanga, passing saved rules).
* `export [md|txt]` — Downloads the terminal session output (default `.md`).

---

## 5. Terminal Controls

* `help` — Shows command help.
* `theme <classic|matrix|amber|cyber>` — Changes terminal color theme (`light` is also available in Settings).
* `crt <on|off>` — Toggles retro CRT scanline effect.
* `history` — Shows command history.
* `banner` / `ssh` — Prints the SSH welcome banner.
* `clear` / `cls` — Clears the terminal screen.
* `exit` / `quit` — Exits terminal view.
