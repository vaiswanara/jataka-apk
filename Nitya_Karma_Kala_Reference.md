# Nitya Karma Kala & Sandhyavandana Technical Reference

This document describes the astronomical inputs, calculation architecture, scriptural basis, verified vs. unverified rules, Vedic time conventions, and known limitations for the **Sankalpa & Nitya Karma** feature in e-Jataka.

---

## 1. Calculation Architecture

All astronomical and Kala calculations reside in `apps/web/src/lib/nityaKarma.ts`, completely decoupled from React presentation components (`apps/web/src/components/SankalpaPage.tsx`).

- **Engine reuse:** Sunrise (`computeSunrise`) and Sunset (`computeSunset`) are computed via the existing Swiss Ephemeris WebAssembly engine (`apps/web/src/engine/panchangam.ts` → `engine/src/geo/sunrise_sunset.rs`).
- **Location reuse:** Location coordinates (`latitude`, `longitude`, `altitude`, `timeZone`, `name`) are read from the application's configured Default Location (`readAppSettings().defaultCityKey` → `cityByKey`).
- **Sankalpa reuse:** The Panchanga and Sankalpa details reuse `calculatePanchangaDay` (`apps/web/src/lib/panchangaMath.ts`), `computeBirthPanchanga` (`apps/web/src/engine/panchangam.ts`), and `SankalpaModal` (`apps/web/src/components/SankalpaModal.tsx`).
- **Time formatting separation:** Changing between **Standard** and **Vedic** time modes only re-formats the computed Unix millisecond timestamps without re-running astronomical calculations.

---

## 2. Astronomical Inputs & Solar Details

For a given local calendar date $D_{\text{date}}$ and location $L(\phi, \lambda, h, \text{tz})$:

1. **Visual Sunrise & Sunset:**
   The Swiss Ephemeris `rise_trans` call in `engine/src/geo/sunrise_sunset.rs` accounts for atmospheric refraction and observer altitude (`altitude` in meters). Therefore, `R` and `S` represent **apparent (visual) sunrise and sunset**, not geometric center-of-disc rise/set.
   - Because the WASM engine searches forward from `00:00 UT` (sunrise) and `12:00 UT` (sunset), `resolveLocalSolarEvent` checks `[D - 1, D, D + 1]` UTC dates and selects the event whose local calendar date in `city.timeZone` matches `dateStr`.
   - Polar-region fallback values (`06:00 UT` / `18:00 UT` when $|\phi| \ge 65^\circ$) are treated as unavailable (`null`) rather than inventing replacement times.

2. **Core Timestamps:**
   - $R$: Selected day's visual sunrise (ms)
   - $S$: Selected day's visual sunset (ms)
   - $P$: Previous day's visual sunset (ms)
   - $R_{\text{prev}}$: Previous day's visual sunrise (ms), used as the reference sunrise for pre-sunrise Vedic time
   - $R_2$: Following day's visual sunrise (ms)

3. **Durations & Solar Noon:**
   - **Dinamana ($D$):** $D = S - R$
   - **Ratrimana ($N_2$):** $N_2 = R_2 - S$ (explicitly uses following day's sunrise $R_2$, never assumed to be $24\text{h} - D$)
   - **Previous Night Duration ($N_1$):** $N_1 = R - P$
   - **Solar Noon (Approximate):** $\text{Solar Noon} = R + \frac{S - R}{2}$. Because the current WASM engine does not expose true astronomical solar transit (meridian passage), this midpoint is **explicitly marked as approximate** in both code and UI.

---

## 3. Trikala Sandhyavandana Rules

### Selected Traditional Ghati Method
For the primary intended audience following the **Rigveda, Ashvalayana Sutra, and Madhva tradition**, all three Sandhyavandana periods display complete **Start | Solar Reference | End** boundaries using the selected **Traditional Ghati Method** (`MS_PER_GHATI = 24 minutes`):

| Sandhya | Start (`From`) | `solarReferenceTime` | End (`To`) | Calculation Status | Scriptural Status |
|---|---|---|---|---|---|
| **Pratah Sandhya** | $R - 2\text{ Ghatis}$ ($-48\text{ min}$) | Visual Sunrise ($R$) | $R + 1\text{ Ghati}$ ($+24\text{ min}$) | Available when $R$ is available | Traditional convention |
| **Madhyahnika** | $\text{Solar Noon} - 1.5\text{ Ghatis}$ ($-36\text{ min}$) | Approximate Solar Noon ($\frac{R+S}{2}$) | $\text{Solar Noon} + 1.5\text{ Ghatis}$ ($+36\text{ min}$) | Available when $R, S$ are available | Traditional convention |
| **Sayam Sandhya** | $S - 1\text{ Ghati}$ ($-24\text{ min}$) | Visual Sunset ($S$) | $S + 2\text{ Ghatis}$ ($+48\text{ min}$) | Available when $S$ is available | Traditional convention |

### Distinction Between Scriptural Statements, Traditional Conventions, and Application Choices
- **Direct Scriptural Statements (*Ashvalayana Grihya Sutra 3.7.3–4*, *Sri Madhvacharya's Sadachara Smriti*):**
  - *Pratah Sandhya:* Give preference to performing the observance before sunrise.
  - *Madhyahnika:* Perform around local solar noon.
  - *Sayam Sandhya:* Give preference to performing the observance while the Sun is still visible, before sunset.
- **Traditional Calculation Conventions:** The numerical Ghati offsets ($-2/+1$, $\pm 1.5$, $-1/+2$ Ghatis) are a selected traditional calculation convention, **not** direct numerical prescriptions from the *Ashvalayana Grihya Sutra* or *Sadachara Smriti*. The complete displayed interval is not of equal ritual preference throughout and must not be interpreted as a universally applicable ritual deadline.
- **Application-Specific Methodological Choices:** Visual sunrise and sunset (refraction + altitude) are provided by the WASM engine, and Solar Noon is approximated as $(R + S) / 2$ until true astronomical solar transit is exposed. Separate metadata (`isAvailable`, `calculationMethod`, `scripturalStatus`) distinguishes calculation availability from scriptural verification.

### Visual vs. Geometric Sunrise/Sunset
- *Sandhya Kala Mayukha* and traditional Smritis distinguish visual solar appearance (and star visibility) from geometric horizon crossings.
- e-Jataka's WASM engine provides **visual (refraction + altitude adjusted)** sunrise and sunset. Geometric sunrise/sunset is not currently exposed.

### Arghya Pradana
- **No separate Arghya Pradana time, countdown, or offset is calculated or prescribed.**
- Arghya Pradana is discussed strictly in the Scriptural References & Information section with attribution to *Ashvalayana Grihya Sutra 3.7.3–4* and Sri Madhvacharya's *Sadachara Smriti*, respecting the user's Veda, Sutra, Sampradaya, and Guru Upadesha.

---

## 4. Nitya Karma Kala (9 Daily Periods)

### A. Fivefold Division of Daytime (Panchadha Vibhaga)
Verified across Smriti and Dharmashastra tradition (e.g., *Dharmasindhu*, *Smriti Muktaphalam*, *Gobhila*/*Daksha* traditions), dividing Dinamana $D = S - R$ into five contiguous equal parts:

1. **Pratah Kala:** $R \rightarrow R + \frac{D}{5}$
2. **Sangava Kala:** $R + \frac{D}{5} \rightarrow R + \frac{2D}{5}$
3. **Madhyahna Kala:** $R + \frac{2D}{5} \rightarrow R + \frac{3D}{5}$
4. **Aparahna Kala:** $R + \frac{3D}{5} \rightarrow R + \frac{4D}{5}$
5. **Sayahna Kala:** $R + \frac{4D}{5} \rightarrow S$

These five periods are strictly contiguous and cover the entire Dinamana $[R, S]$ without gaps.

### B. Night & Twilight Kalas

| Kala | Implemented Formula | Traditional Basis & Methodological Differences |
|---|---|---|
| **Brahma Muhurta** | $R - \frac{2N_1}{15} \rightarrow R - \frac{N_1}{15}$ | 14th of 15 night Muhurtas (*Ashtanga Hridayam, Sutrasthana 2.1*; *Dharmasindhu*). On a 12-hour night ($N_1 = 720\text{ min}$), this equals $R - 96\text{ min}$ to $R - 48\text{ min}$. *Alternative method:* Fixed 2 Muhurtas (96 min) to 1 Muhurta (48 min) before sunrise. |
| **Arunodaya** | $R - 96\text{ min} \rightarrow R$ | 4 Ghatis (96 minutes) before sunrise (*Dharmasindhu* / *Nirnayasindhu* Vrata rules). *Alternative method:* Some traditions define Arunodaya as 3 Ghatis (72 min) or proportional $\frac{N_1}{15}$ / $\frac{2N_1}{15}$ before sunrise. |
| **Pradosha Kala** | $S \rightarrow S + \frac{3N_2}{15}$ | First 3 Muhurtas ($\frac{1}{5}$th) of Ratrimana $N_2 = R_2 - S$ (equivalent to 6 Ghatis / 144 min on a 12-hour night). *Alternative method:* For *Pradosha Vrata*, texts such as *Dharmasindhu* / *Shivadharmottara* often specify fixed 3 Ghatis (72 min) after sunset. |
| **Nishitha Kala** | $S + \frac{7N_2}{15} \rightarrow S + \frac{8N_2}{15}$ | 8th of 15 night Muhurtas, centered on the midpoint of Ratrimana $N_2 = R_2 - S$ (*Dharmasindhu* / *Nirnayasindhu*). |

---

## 5. Standard & Vedic Time Conventions

- **Standard Mode:** 12-hour local wall-clock time (`hh:mm AM/PM`) in `city.timeZone` using ASCII digits (`0–9`).
- **Midnight Crossing:** Any timestamp whose local calendar date in `city.timeZone` is after `dateStr` is tagged with `(+1)`.
- **Vedic Mode:**
  - $1\text{ Ghati} = 24\text{ minutes}$
  - $1\text{ Vighati} = 24\text{ seconds}$
  - $1\text{ Lipta} = 0.4\text{ seconds}$
  - $1\text{ Muhurta} = 2\text{ Ghati}$
  - Times $\ge R$ are measured from selected day's sunrise $R$ (displayed as `GG:VV` Gh:Vi).
  - **Pre-sunrise times ($t < R$):** Brahma Muhurta and Arunodaya occur before $R$. Rather than silently converting them to positive values or negative offsets, `formatVedicTimestamp` measures them from the **previous day's sunrise** $R_{\text{prev}}$ and explicitly labels them with a `Prev. SR` reference indicator.

---

## 6. Localization Structure

All UI labels, Kala names, traditional usage descriptions, scriptural notes, and disclaimers are localized in:
- English (`en`)
- Kannada (`kn`)
- Telugu (`te`)

via `apps/web/src/lib/nityaKarmaCopy.ts` (preserving the independent language selector inside `SankalpaModal` via `localStorage` key `ejataka-sankalpa-lang`, while the dedicated page also persists its language preference cleanly). All numeric outputs use English digits (`0–9`).

---

## 7. Known Limitations

1. **Approximate Solar Noon:** Uses $\frac{R + S}{2}$ because the WASM engine does not yet expose true astronomical solar transit.
2. **Selected Traditional Ghati Convention:** The displayed Sandhyavandana Ghati windows ($-2/+1$, $\pm 1.5$, $-1/+2$ Ghatis) are a consistent traditional calculation convention rather than direct numerical rules from *Ashvalayana Grihya Sutra* or *Sadachara Smriti*, and should not be treated as equal-preference intervals or universal deadlines.
3. **Polar Latitudes:** At $|\phi| \ge 65^\circ$ during polar day/night, sunrise/sunset may be unavailable (`null`), and dependent Sandhya/Kala periods gracefully display `—`.
