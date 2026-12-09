# e-Jataka 3.0 — Custom Command & Rule Syntax Guide

This guide documents all **Custom Commands (Quick Formula / Bulk Rules)** supported on the **Jataka Analysis (Jataka Analyzer)** page, **Custom Rules Studio** (`apps/web/src/lib/customRuleParser.ts`), and **Astro Terminal (SSH CLI)**.

---

## 1. Basic Building Blocks (Tokens)

### Planets (Case-Insensitive)
| Planet | Accepted Shorthand & Aliases |
| :--- | :--- |
| **Sun** | `Su`, `Sun`, `Surya` |
| **Moon** | `Ch`, `Mo`, `Moon`, `Chandra` |
| **Mars** | `Ku`, `Ma`, `Mars`, `Kuja`, `Mangala` |
| **Mercury** | `Bu`, `Me`, `Mercury`, `Budha` |
| **Jupiter** | `Gu`, `Ju`, `Jupiter`, `Guru` |
| **Venus** | `Sk`, `Ve`, `Venus`, `Shukra`, `Sukra` |
| **Saturn** | `Sa`, `Saturn`, `Shani`, `Sani` |
| **Rahu** | `Ra`, `Rahu` |
| **Ketu** | `Ke`, `Ketu` |

### Houses, Rashis & Lords
- **Houses:** `H1` to `H12`
- **Rashis (Signs):** `R1` (Mesha) to `R12` (Meena)
- **House Lords:** `L1` to `L12`

### Chart Prefixes & Cross-Chart Dot Notation (Optional)
- **Default:** `D1` (Natal Rashi) when omitted.
- **Line Prefix:** `D9: <condition>` or `[D9] <condition>`
- **Cross-Chart Dot Notation:** Prefix any planet, house, or lord with `N.` / `D.` (`D1`), `D9.`, `T.` (`T1`), `T9.`, `P.` (`P1`), `P9.`, etc.:
  - `T9.Gu aspects D9.Sk` (Transit Navamsha Jupiter aspects Natal Navamsha Venus)
  - `N.Gu in T.H5` (Natal Jupiter in Transit 5th House)
  - `T.Sa conjunct N.L1` (Transit Saturn conjunct Natal 1st Lord)
  - `P9.L1 aspects D9.L7` (Prashna Navamsha 1st Lord aspects Natal Navamsha 7th Lord)
- **Natal Charts:** `D1`, `D2`, `D3`, `D4`, `D7`, `D9`, `D10`, `D12`, `D16`, `D24`, `D30`, `D60`
- **Transit Charts:** `T1`, `T2`, `T3`, `T4`, `T7`, `T9`, `T10`, `T12`, `T16`, `T24`, `T30`, `T60`
- **Prashna Charts:** `P1`, `P2`, `P3`, `P4`, `P7`, `P9`, `P10`, `P12`, `P16`, `P24`, `P30`, `P60`

### Logical Combinators & Bulk Import Format
- **AND:** `AND` or `&&` (all conditions must pass)
- **OR:** `OR` or `||` (any condition in the group can pass; subsequent `OR` clauses without a chart prefix inherit the first clause's chart prefix)
- **Bulk / Line Format** (supports `|` or Tab-separated columns; lines starting with `#` or `//` are ignored):
  - `Formula`
  - `Name | Formula`
  - `ID | Name | Formula`
  - `ID | Name | Formula | Reference Note`

---

## 2. Supported Custom Commands

### 1. Placement (House / Rashi) & House Malefic Checks
Checks whether a planet or house lord is placed in (or excluded from) a specific House (`H1–H12`) or Rashi (`R1–R12`), or checks multi-malefic occupancy / aspect on a house.
- **Syntax:**
  - `[Chart:] <Planet|Lx> <in|notin|not in> <Hx|Rx>`
  - `[Chart:] 2+ Malefics in <Hx>` (two or more of `Sun`, `Mars`, `Saturn`, `Rahu`, `Ketu` occupy `<Hx>`)
  - `[Chart:] Malefic aspects <Hx>` (any natural malefic `Sun`, `Mars`, `Saturn`, `Rahu`, `Ketu` aspects `<Hx>`)
- **Examples:**
  ```text
  L2 in H11
  Ku notin H8
  D9: Sk in R12
  2+ Malefics in H6
  Malefic aspects H6
  ```

### 2. Placement from Reference Anchor (`JR`, `JL`, `TR`, `TL`, `PR`, `PL`, Any Planet / Lord / House)
Checks whether a planet or house lord is in (or not in) a specific house counted from a reference Rashi, Lagna, Planet, Bhava Lord, or House (case-insensitive):
- `JR` (or `Ch`, `Moon`, `Chandra`): **Janma Rashi** (Natal Moon)
- `JL`: **Janma Lagna** (Natal Lagna)
- `TR`: **Transit Rashi** (Transit Moon)
- `TL`: **Transit Lagna**
- `PR`: **Prashna Rashi** (Prashna Moon)
- `PL`: **Prashna Lagna**
- `<Planet>` (`Su`, `Ma`, `Me`, `Gu`, `Sk`, `Sa`, `Ra`, `Ke`, etc.): **Any Planet**
- `<L1–L12>`: **Any House Lord**
- `<H1–H12>`: **Any House**
- **Syntax:** `[Chart:] <Planet|Lx> from <Anchor> <in|notin|not in> <Hx>` (supports cross-chart prefixes like `T1.Gu from D9.Su in H5`)
- **Examples:**
  ```text
  Sa from JR in H12
  Me from Su in H2
  L9 from L4 in H4
  Sa from H5 notin H8
  T1: Gu from JR in H5
  T1: Gu from JL in H9
  T1: Sk from TR in H7
  Gu from PL in H5
  ```

### 3. Aspect (Graha Drishti)
Checks if a planet or house lord aspects (or does not aspect) a House, Rashi (Sign), another Planet, or another House Lord.
- **Syntax:** `[Chart:] <Planet|Lx> <aspects|aspect|notaspects|not aspects> <Hx|Rx|Ly|Planet>`
- **Examples:**
  ```text
  Gu aspects H7
  Gu aspects R11
  L10 aspects L1
  Sa notaspects Ch
  ```

### 4. Conjunction (Yuti)
Checks if a planet or house lord is conjunct (or not conjunct) with another Planet, House Lord, or located in a House. *(Note: Shared lordship—one planet owning two houses—is not treated as a planetary conjunction.)*
- **Syntax:** `[Chart:] <Planet|Lx> <conjunct|conj|with|noconjunct|notconjunct|not conjunct> <Planet|Ly|Hx>`
- **Examples:**
  ```text
  L1 conjunct L5
  Su conjunct Bu
  Sa noconjunct H7
  ```

### 5. Association (Yuti / Drishti / Parivartana)
Checks if two house lords are connected via conjunction, aspect, or mutual exchange, or if two planets are associated.
- **Syntax:** `[Chart:] Association [between] <Lx|Planet1> <and|&|with> <Ly|Planet2>`
- **Examples:**
  ```text
  Association between L5 and L9
  Association between Gu and Ch
  ```

### 6. Parivartana (Mutual Exchange)
Checks if two house lords are in mutual sign exchange (Parivartana Yoga).
- **Syntax:** `[Chart:] <Parivartana|Exchange> [between] <Lx> <and|&|with> <Ly>`
- **Examples:**
  ```text
  Parivartana between L1 and L9
  D9: Exchange between L7 and L1
  ```

### 7. Dignity, Strength, Maitri & Avastha
Checks strength, sign dignity, Panchadha/Natural Maitri, or combust / retrograde status of a planet or house lord.
*(Note: Strength `Strong`/`Weak` works for both House Lords `L1–L12` and Planets. Sign Dignity/Maitri/Avastha for individual planets excludes `Ra` and `Ke`.)*
- **Syntax:** `[Chart:] <Planet|Lx> is [not] <State>`
- **Supported States:**
  - **Strength (Lords & Planets):** `Strong`, `Weak`
  - **Dignity:** `Own` (`Own sign`, `Swakshetra`), `Exalted` (`Uccha`, `Uchcha`), `Debilitated` (`Neecha`)
  - **Avastha (must use `is not`):** `not Combust` (`Astangata`/`Ashtangatha`), `not Retrograde` (`Vakri`)
  - **Panchadha Maitri:** `GF` (`Great Friend`), `Friendly`, `F` (`Friend`, `Mitra`), `N` (`Neutral`, `Sama`), `E` (`Enemy`, `Shatru`), `GE` (`Great Enemy`)
  - **Natural Maitri:** `NatFriend` (`Natural Friend`, `NF`), `NatNeutral` (`Natural Neutral`, `NN`), `NatEnemy` (`Natural Enemy`, `NE`)
- **Examples:**
  ```text
  L1 is Strong
  Gu is Exalted
  Gu is Combust
  Sk is not Combust
  Bu is Retrograde
  L10 is GF
  ```

### 8. Dasha Period (`MD`, `AD`, `PD`)
Checks whether the active Mahadasha (`MD`), Antardasha (`AD`), or Pratyantardasha (`PD`) is ruled by (or not ruled by) a planet or house lord.
- **Syntax:** `<MD|AD|PD> <is|in|is not|notin|not in> <Planet|Lx>`
- **Examples:**
  ```text
  MD in Gu
  AD in L10
  PD notin Sa
  ```

### 9. Dasha MD-AD Combination
Checks whether the active Mahadasha and Antardasha are ruled by the two specified house lords in either order (`Lx-Ly` or `Ly-Lx`).
- **Syntax:** `MD-AD [of] <Lx> <and|&> <Ly>`
- **Examples:**
  ```text
  MD-AD of L1 and L9
  MD-AD of L5 & L10
  ```

### 10. SAV & Shadbala Comparisons
Compares Sarvashtakavarga (SAV) bindus of two houses, or compares normalized Shadbala strength ratios of two house lords.
- **Syntax:**
  - `SAV <Hx> > <Hy>`
  - `Shadbala <Lx> > <Ly>`
- **Examples:**
  ```text
  SAV H6 > H1
  SAV H11 > H12
  Shadbala L1 > L6
  ```

---

## 3. Complete Practical Example (Bulk Import Ready)

You can paste the following block directly into **Quick Formula / Bulk** on the Jataka Analysis page or Custom Rules Studio:

```text
# Career & Rajayoga Study Rules
CR01 | Strong Lagna Lord | L1 is Strong AND L1 is not Combust | Lagna strength check
CR02 | Dharma-Karma Yoga | Association between L9 and L10 | BPHS Rajayoga
CR03 | 10th Lord in D10 | D10: L10 is Strong OR D10: L10 in H10 | Dashamsha verification
CR04 | Gains Over Expenses | SAV H11 > H12 | Ashtakavarga bindu check
CR05 | Active Dasha & Transit | MD-AD of L1 and L10 AND T1: Gu from Ch in H5 | Timing trigger
```

---

## 4. Using Custom Commands in Astro Terminal (SSH CLI)

First activate a chart in the Terminal with `load <number>` or `chart <YYYY-MM-DD> <HH:mm> <city>`, then run any custom formula:

- **With `check` / `rule` / `eval`:**
  ```text
  check L1 is Strong AND Gu aspects H7
  rule D9: Sk in R12 OR MD in Gu
  check --date 2026-12-01 T1: Gu from Ch in H5
  ```
- **Direct Formula (no prefix needed):**
  ```text
  L1 is Strong AND L1 is not Combust
  Parivartana between L1 and L9
  MD in Gu
  ```
- **Run All Saved Jataka Analyzer Rules:**
  ```text
  rules
  rules --passed
  rules --failed
  rules --date 2026-12-01 career
  ```
- **Power-User Terminal Commands:**
  ```text
  scan Parivartana between L1 and L9
  when T1: Gu from JR in H5 AND MD in Gu --from 2026-12-01 --to 2027-06-01
  when gurubalam --from 2026-11-27 --to 2031-11-27
  when sadesati --from 2025-01-01 --to 2045-01-01
  when-rule Dhana Yoga --from 2026-11-27 --to 2030-11-27
  templates
  what
  what 2026-12-15
  who Gu is Exalted
  sav
  yogas
  tara
  timeline 10
  where Gu
  where L1 is Strong
  export md
  save-rule Dhana Yoga | L2 in H11 AND L11 in H2
  compare 1 2 L1 is Strong
  compare 1 2 rules
  explain L2 in H11 AND SAV H11 > H12
  why L2 in H11 AND SAV H11 > H12
  if (Gu is Combust) then "Guru is Astangata" else "Guru is Clear"
  if (L10 in H10) then "Strong Karma Yoga" elif (L10 in H6) then "Service Career" else "General Career"
  if (MD is Gu) then (when Gu aspects H10) else (when Sa aspects H10)
  ```
- **Transit Panchanga & Tara Bala Filters (can be combined in `when` / `check`):**
  ```text
  when Tara in Good AND Vara in Guruvara --from 2026-11-27 --to 2027-03-01
  when T.Gu from JR in H5 AND Tara in Sampat OR Tara in Kshema --from 2026-11-27 --to 2027-03-01
  Tithi notin 4 AND Tithi notin 8 AND Tithi notin 14 AND Tithi notin 30
  Nakshatra in Pushya
  ```

---

## 5. AI-Generated Profiles, Section Headers & Explanations (JSON)

For generating full **Jataka Analyzer Profiles** via Google Gemini or ChatGPT (including **Special Conditions**, **Section Headers** via `resultHeaders` + `resultOrder`, **Classical Shloka References** via `resultCardMeta[].reference`, **Horoscope Effect / Phala Explanations** via `resultCardMeta[].explanation`, and **Outcome Polarity Colors** via `resultCardMeta[].polarity` = `"favourable" | "challenging" | "neutral"`, as well as **Nabhasa, Malika, Gulika, Shodashavarga Amsas, D60 Shashtiamsa, D9 Dispositor, Papakartari, Arudha, and Dynamic Count** fields used in `yoga.json`), see **`Jataka_Analyzer_AI_Reference.md`** and import the generated JSON via **Profile → + Manage → Import Profile (JSON)** or **Import Profile Code**.

---

## 6. Muhurtha Finder Custom Conditions (Ashtama Lagna Dosham Example)

In **Muhurtha Finder** (`Settings (⚙️) → Custom Conditions`), you can build rules using **Person 1 / Person 2 Janma Lagna** (`janmaLagna:1`, `janmaLagna:2`) and **Muhurtha Lagna from Janma Lagna** (`muhurthaLagnaFromJanma:1`, `muhurthaLagnaFromJanma:2`).

### Ashtama Lagna Dosham (Marriage Only)
- **Rule:** For **2. Marriage**, the Muhurtha Lagna must **not** be the **8th sign** from either Person 1's or Person 2's **Janma Lagna (D1-H1)**.
  - *Example:* If Bride's Janma Lagna is **Tula** (Libra) and the candidate Muhurtha Lagna is **Vrishabha** (Taurus), Vrishabha is the 8th sign from Tula — so that Muhurtha Lagna is rejected.
- **Built-in Toggle:** **Settings (⚙️) → Lagna Doshas → `Ashtama Lagna Dosham`** (automatically applies to `2. Marriage` when `Person 1 Janma Lagna` or `Person 2 Janma Lagna` is selected).
- **Custom Condition Setup (UI):**
  1. Select **Event Type**: `2. Marriage` and choose **Person 1 Janma Lagna** / **Person 2 Janma Lagna**.
  2. Open **Settings (⚙️) → Custom Conditions → Add custom condition** with **Group Mode: `All`**:
     - `Person 1 Muhurtha Lagna from Janma Lagna` **`is not`** `Position 8 from Janma Lagna`
     - `Person 2 Muhurtha Lagna from Janma Lagna` **`is not`** `Position 8 from Janma Lagna`
- **JSON Equivalent:**
  ```json
  {
    "id": "custom-ashtama-lagna",
    "name": "Ashtama Lagna Dosham",
    "events": ["marriage"],
    "groups": [
      {
        "mode": "all",
        "clauses": [
          { "field": "muhurthaLagnaFromJanma:1", "value": 8, "negate": true },
          { "field": "muhurthaLagnaFromJanma:2", "value": 8, "negate": true }
        ]
      }
    ]
  }
  ```
