# e-Jataka 3.0 — Jataka Analyzer Special & Custom Conditions AI Reference

> **Purpose:** Share or attach this file to **Google Gemini** (or any AI assistant) when asking it to generate **Custom Formulas**, **Custom Rules**, or **Importable Profile JSON** for the **Jataka Analyzer** page in e-Jataka 3.0.
>
> For **text-based Quick Formula / Custom Command** syntax (e.g., `Gu in H1`, `T9.Gu aspects D9.Sk`), also see `Custom_Code_Syntax.md`.

---

## How to Prompt Google Gemini Using This File

Copy and paste a prompt like this along with this file:

> *"Using `Jataka_Analyzer_AI_Reference.md`, create a Jataka Analyzer Profile JSON (for Import Profile Code) for **[Topic Name, e.g., Rajayoga / Medical Career / Foreign Travel]** with 10–15 classical astrological rules. Use exact field keys, option values, and chart keys from the reference. Group the rules logically using topic-appropriate section headers in `conditions.resultHeaders` (with `level` 2 or 3) and order all headers and rule IDs (`"header:..."`, `"bhava-..."`, `"custom-..."`) in `conditions.resultOrder`. For each rule, include `conditions.resultCardMeta["custom-<ruleId>"]` (or `"bhava-<bhavaKey>"`) with `polarity` (`"favourable"`, `"challenging"`, or `"neutral"`), an optional `explanation` describing what astrological effect/result (Phala) this condition produces in the horoscope, and where a verified Classical Reference / Shloka exists (e.g., BPHS, Phaladeepika, Saravali, Jataka Parijata), include the grantha, chapter/shloka, and short Sanskrit/meaning in `reference` (and optionally a brief summary in `note`, max 160 chars). Do NOT set `customTitle` in `resultCardMeta` if it is identical to `customRule.name` (omit `customTitle` unless overriding with a different title, otherwise the title displays twice). Only cite a shloka/verse if you are certain it is authentic; otherwise omit the verse number. Output ONLY valid JSON inside a single ` ```json ` code block with NO citation brackets (like `[1]` or `[3-10]`) inside the JSON."*

---

## 1. Special Conditions (`ExtendedConditionFlags`)

These are boolean flags (`true` / `false`) stored inside `conditions` of a Profile.

### A. Special Conditions & Yogas (`special`)
| Key | Label / Meaning |
| :--- | :--- |
| `balarishta` | Balarishta check |
| `nakshatraPadaDosha` | Nakshatra Pada Dosha check |
| `vargottamaLagna` | Vargottama Lagna (D1 & D9 same sign) |
| `shubhaKartariLagna` | Shubha Kartari Lagna (benefics in 2nd & 12th from Lagna) |
| `noPapaKartariLagna` | No Papa Kartari on Lagna (no malefics in 2nd & 12th) |
| `gajakesariYoga` | Gajakesari Yoga (Guru in Kendra 1,4,7,10 from Chandra) |
| `budhadityaYoga` | Budhaditya Yoga (Surya + Budha conjunction) |
| `panchaMahapurusha` | Pancha Mahapurusha Yoga |
| `noKemadruma` | No Kemadruma Yoga |
| `neechaBhanga` | Neecha Bhanga Rajayoga (if debilitated) |
| `noGrahaYuddha` | No Graha Yuddha (Planetary War) |

### B. Divisional Charts — D9 Navamsha (`varga`)
| Key | Label / Meaning |
| :--- | :--- |
| `d9BeneficsKendra` | Benefics (Guru/Sukra) in D9 Kendra |
| `d9LagnaLordKendraTrikona` | D1 Lagna Lord in D9 Kendra/Trikona |
| `d9MoonKendraTrikona` | Chandra in D9 Kendra/Trikona |
| `pushkaraNavamshaLagna` | Lagna in Pushkara Navamsha |
| `pushkaraNavamshaBenefics` | Guru or Sukra in Pushkara Navamsha |

### C. Strength & Ashtakavarga (`strength`)
| Key | Label / Meaning |
| :--- | :--- |
| `shadbalaLagnaLord` | Lagna Lord Shadbala >= 100% |
| `savLagna28` | Lagna SAV >= 28 Bindus |
| `sav10th28` | 10th House SAV >= 28 Bindus |
| `sav11th28` | 11th House SAV >= 28 Bindus |
| `bavLagnaLord4` | Lagna Lord BAV >= 4 Bindus |
| `bavGuru4` | Guru BAV >= 4 Bindus |
| `bavMoon4` | Chandra BAV >= 4 Bindus |
| `bavDebilitated4` | Debilitated planet BAV >= 4 Bindus |
| `savKendraGtDusthana` | Avg Kendra SAV > Avg Dusthana SAV |
| `savTrikonaGtDusthana` | Avg Trikona SAV > Avg Dusthana SAV |
| `sav1Gt6` | 1st House SAV > 6th House SAV |
| `sav11Gt12` | 11th House SAV > 12th House SAV |

**Dynamic Ashtakavarga Threshold Fields:**
- `savHouses`: `number[]` (e.g., `[1, 10, 11]`) — Houses to check SAV
- `savMinBindus`: `number` (default `28`) — Minimum SAV bindus
- `bavPlanets`: `string[]` (from `"Sun"`, `"Moon"`, `"Mars"`, `"Mercury"`, `"Jupiter"`, `"Venus"`, `"Saturn"`)
- `bavMinBindus`: `number` (default `4`) — Minimum BAV bindus

### D. Transit / Gochara (`transit`)
| Key | Label / Meaning |
| :--- | :--- |
| `transitGuruFavorable` | Transit Guru Shubha (from Janma Rashi) |
| `transitShaniFavorable` | Transit Shani Shubha (from Janma Rashi) |
| `noSadeSati` | No Sade Sati |
| `noAshtamaShani` | No Ashtama Shani |
| `doubleTransitLagna` | Double Transit on Lagna (Guru & Shani) |
| `doubleTransit10th` | Double Transit on 10th House |
| `doubleTransit7th` | Double Transit on 7th House |

### E. Vimshottari Dasha (`dasha`)
| Key | Label / Meaning |
| :--- | :--- |
| `mdLordKendraTrikona` | Mahadasha Lord in Kendra/Trikona |
| `adLordKendraTrikona` | Antardasha Lord in Kendra/Trikona |
| `mdLordNotDusthana` | Mahadasha Lord not in 6, 8, 12 |
| `adLordNotDusthana` | Antardasha Lord not in 6, 8, 12 |
| `mdBenefic` | Mahadasha Lord is Natural Benefic |
| `mdAdMutualKendraTrikona` | MD & AD Lords in Kendra/Trikona mutually |

---

## 2. Bhava Rules (`bhavaRules`)

Each key in `bhavaRules` maps to `{ "enabled": true, "houses": [1, 4, 7, 10] }` (numbers `1`–`12`).

| Pattern | Example Keys |
| :--- | :--- |
| `placement:<Planet>:require` / `exclude` | `placement:Jupiter:require`, `placement:Saturn:exclude` (all 9 planets + `"Benefics"`, `"Malefics"`) |
| `lord_placement:<1-12>:require` / `exclude` | `lord_placement:1:require`, `lord_placement:7:exclude` |
| `aspect:<Planet>:require` / `exclude` | `aspect:Jupiter:require`, `aspect:Mars:exclude` (**7 planets `Sun`..`Saturn` + `"Benefics"`, `"Malefics"` ONLY — NOT `Rahu`/`Ketu`**; for Rahu/Ketu use `classical:planet-house-assoc:Rahu`) |
| `lord_aspect:<1-12>:require` / `exclude` | `lord_aspect:5:require`, `lord_aspect:9:require` |
| `conjunction:<Planet>:require` / `exclude` | `conjunction:Venus:require` |
| `lord_conjunction:<1-12>:require` / `exclude` | `lord_conjunction:1:require` |
| `rashi:<Planet>:require` / `exclude` | `rashi:Moon:require` |
| `lord_rashi:<1-12>:require` / `exclude` | `lord_rashi:10:require` |
| `avastha:planet:<state>` | `neecha`, `combust`, `retrograde` (`negate: false` only) |
| `avastha:lord:<state>` | `neecha`, `combust`, `retrograde` (`negate: false` only) |
| `empty` | `empty` (Houses must be empty; in custom rules use `bhava:empty`) |

---

## 3. Custom Rules (`FinderCustomRule`) Schema

Each Custom Rule has:
```json
{
  "id": "unique-rule-id",
  "name": "Short Rule Title (max 80 chars)",
  "note": "Optional explanation (max 160 chars)",
  "events": ["general"],
  "groups": [
    {
      "mode": "all",
      "clauses": [
        { "field": "classical:dignity:lord", "value": 1, "negate": false, "chart": "D1" }
      ]
    }
  ]
}
```
- **`groups[].mode`**: `"all"` (AND — all clauses must pass) or `"any"` (OR — at least one clause must pass). Multiple groups are combined with AND.
- **`negate`**: `false` (must match) or `true` (must NOT match).
- **`chart`** (optional, defaults to `"D1"`):
  - Natal: `"D1"`, `"D2"`, `"D3"`, `"D4"`, `"D7"`, `"D9"`, `"D10"`, `"D12"`, `"D16"`, `"D24"`, `"D30"`, `"D60"`
  - Transit: `"T1"`, `"T2"`, `"T3"`, `"T4"`, `"T7"`, `"T9"`, `"T10"`, `"T12"`, `"T16"`, `"T24"`, `"T30"`, `"T60"`

### Common Option Values (`value`)
- **Planets (strings):** `"Sun"`, `"Moon"`, `"Mars"`, `"Mercury"`, `"Jupiter"`, `"Venus"`, `"Saturn"`, `"Rahu"`, `"Ketu"`
  *(Note: For `classical:dignity:planet*` and `classical:bav:*`, only the 7 planets `"Sun"`..`"Saturn"` are used.)*
- **Houses (numbers):** `1` to `12`
- **Bhava Lords (numbers):** `1` to `12`
- **Rashis (numbers):** `0` (Mesha) to `11` (Meena)
- **Pushkara Points (strings):** `"Lagna"`, `"Sun"`, `"Moon"`, `"Mars"`, `"Mercury"`, `"Jupiter"`, `"Venus"`, `"Saturn"`, `"Rahu"`, `"Ketu"`

---

## 4. Custom Condition Field Keys (`clause.field`)

### A. Vimshottari Dasha Fields (`dasha:*`)
| Field Key | Meaning | `value` Type |
| :--- | :--- | :--- |
| `dasha:md` / `dasha:ad` / `dasha:pd` | Mahadasha / Antardasha / Pratyantardasha Lord is Planet | Planet (`"Sun"`..`"Ketu"`) |
| `dasha:md:lord` / `dasha:ad:lord` / `dasha:pd:lord` | MD / AD / PD Lord owns House | Lord (`1`–`12`) |
| `dasha:md:house` / `dasha:ad:house` / `dasha:pd:house` | MD / AD / PD Lord placed in House | House (`1`–`12`) |
| `dasha:md:rashi` / `dasha:ad:rashi` / `dasha:pd:rashi` | MD / AD / PD Lord placed in Rashi | Rashi (`0`–`11`) |

### B. Classical Dignity, Strength & BAV (`classical:*`)
| Field Key | Meaning | `value` Type |
| :--- | :--- | :--- |
| `classical:dignity:planet` | Planet in Exalted or Own Sign | Planet (`"Sun"`..`"Saturn"`) |
| `classical:dignity:planet-own` | Planet in Own Sign | Planet (`"Sun"`..`"Saturn"`) |
| `classical:dignity:planet-exalted` | Planet is Exalted | Planet (`"Sun"`..`"Saturn"`) |
| `classical:dignity:planet-debilitated` | Planet is Debilitated (Neecha) | Planet (`"Sun"`..`"Saturn"`) |
| `classical:dignity:planet-combust` | Planet is Combust | Planet (`"Sun"`..`"Saturn"`) |
| `classical:dignity:planet-retrograde` | Planet is Retrograde | Planet (`"Sun"`..`"Saturn"`) |
| `classical:dignity:planet-nat-friend` / `-nat-neutral` / `-nat-enemy` | Natural Friendship (Naisargika) | Planet (`"Sun"`..`"Saturn"`) |
| `classical:dignity:planet-pm-friendly` / `-pm-gf` / `-pm-friend` / `-pm-neutral` / `-pm-enemy` / `-pm-ge` | Panchadha Maitri (Planet) | Planet (`"Sun"`..`"Saturn"`) |
| `classical:dignity:lord` | Bhava Lord in Exalted or Own Sign | Lord (`1`–`12`) |
| `classical:dignity:lord-own` / `-exalted` / `-debilitated` / `-combust` / `-retrograde` | Bhava Lord Dignity | Lord (`1`–`12`) |
| `classical:dignity:lord-nat-friend` / `-nat-neutral` / `-nat-enemy` | Natural Friendship (Bhava Lord) | Lord (`1`–`12`) |
| `classical:dignity:lord-pm-friendly` / `-pm-gf` / `-pm-friend` / `-pm-neutral` / `-pm-enemy` / `-pm-ge` | Panchadha Maitri (Bhava Lord) | Lord (`1`–`12`) |
| `classical:strength:planet-strong` / `-planet-weak` | Planet Strength (Shadbala / Dignity) | Planet (`"Sun"`..`"Ketu"`) |
| `classical:strength:lord-strong` / `-lord-weak` | Bhava Lord Strength | Lord (`1`–`12`) |
| `classical:shadbala-lord-gt:<H>` | Lord `<H>` normalized Shadbala ratio > Lord | Lord (`1`–`12`) |
| `classical:sav-gt:<H>` | House `<H>` SAV Bindus > House | House (`1`–`12`) |
| `classical:house-benefic-influence` | Favourable (Benefic) influence on House | House (`1`–`12`) |
| `classical:house-malefics-2plus` | Two or more Natural Malefics (`Sun`, `Mars`, `Saturn`, `Rahu`, `Ketu`) in House | House (`1`–`12`) |
| `classical:house-malefic-aspect` | Natural Malefic aspect on House (`Sun`, `Mars`, `Saturn`, `Rahu`, `Ketu`) | House (`1`–`12`) |
| `classical:pushkara:planet` | Point in Pushkara Navamsha | `"Lagna"` or Planet |
| `classical:bav:4plus` / `classical:bav:5plus` | Planet BAV >= 4 / >= 5 Bindus | Planet (`"Sun"`..`"Saturn"`) |

### C. Classical Planet & Lord Relationships (`classical:*`)
*(Replace `<Planet>` with `"Sun"`..`"Ketu"`, and `<H>` with `1`..`12`)*
| Field Key Pattern | Meaning | `value` Type |
| :--- | :--- | :--- |
| `classical:planet-assoc:<Planet>` | Planet associated with Planet | Planet |
| `classical:planet-conj:<Planet>` | Planet conjoined with Planet | Planet |
| `classical:planet-aspect:<Planet>` | Planet aspects Planet | Planet |
| `classical:planet-aspect-lord:<Planet>` | Planet aspects Bhava Lord | Lord (`1`–`12`) |
| `classical:planet-aspect-rashi:<Planet>` | Planet aspects Rashi | Rashi (`0`–`11`) |
| `classical:planet-house-assoc:<Planet>` | Planet influences House | House (`1`–`12`) |
| `classical:planet-in-lord-sign:<Planet>` | Planet in own sign of Bhava Lord | Lord (`1`–`12`) |
| `classical:planet-owns-rashi:<Planet>` | Planet owns Rashi | Rashi (`1`–`12`, Mesha=`1`..Meena=`12`) |
| `classical:planet-owns-house:<Planet>` | Planet owns House | House (`1`–`12`) |
| `classical:planet-conj-lord:<Planet>` | Planet conjoined with Bhava Lord | Lord (`1`–`12`) |
| `classical:lord-aspect-planet:<H>` | Lord `<H>` aspects Planet | Planet |
| `classical:lord-aspect-rashi:<H>` | Lord `<H>` aspects Rashi | Rashi (`1`–`12`, Mesha=`1`..Meena=`12`) |
| `classical:lord-house-assoc:<H>` | Lord `<H>` associated with House | House (`1`–`12`) |
| `classical:lord-fav-assoc:<H>` / `classical:lord-adv-assoc:<H>` | Lord `<H>` favourably/adversely associated with Lord | Lord (`1`–`12`) |
| `classical:lord-conj:<H>` | Lord `<H>` conjoined with Lord (excludes shared lordship) | Lord (`1`–`12`) |
| `classical:parivartana:<H>` | Lord `<H>` in Parivartana (sign exchange) with Lord | Lord (`1`–`12`) |
| `classical:lord-conj-planet:<H>` | Lord `<H>` conjoined with Planet | Planet |
| `classical:lord-aspect:<H>` | Lord `<H>` aspects Lord | Lord (`1`–`12`) |
| `classical:lord-in-sign:<H>` | Lord `<H>` placed in own sign of Lord | Lord (`1`–`12`) |
| `classical:lord-in-planet-sign:<H>` | Lord `<H>` placed in own sign of Planet | Planet |
| `classical:lord-owns-rashi:<H>` | Lord `<H>` owns Rashi | Rashi (`1`–`12`, Mesha=`1`..Meena=`12`) |
| `classical:lord-owns-house:<H>` | Lord `<H>` owns House | House (`1`–`12`) |
| `classical:lord-is-planet:<H>` | Lord `<H>` is Planet | Planet |

### D. Bhava Rule Fields inside Custom Rules (`bhava:*`)
Prefix a `bhavaRules` key with `bhava:` — **ONLY these kinds are supported in `customRules`**: `empty`, `placement`, `aspect`, `rashi`, `lord_placement`, `lord_rashi`, `avastha_lord`, `avastha_planet`, `conjunction`, `lord_conjunction`, `lord_aspect` (e.g., `bhava:placement:Jupiter:require`, `bhava:lord_placement:1:require`, `bhava:rashi:Saturn:require`, `bhava:empty`).
- **IMPORTANT:** `bhava:shuddhi:*` is **NOT** supported in `customRules` (`shuddhi` is only for `conditions.bhavaRules`). Inside `customRules`, use `classical:house-benefic-influence` or `classical:house-malefic-aspect` instead.
- **Values:** House number `1`–`12` (or Rashi `1`–`12`, where `1` = Mesha, `2` = Vrishabha, ..., `12` = Meena for `rashi` / `lord_rashi` — **never `0`**).
- Note: `bhava:*` clauses only support `"negate": false`, and `bhava:aspect:*` only supports `Sun`..`Saturn` (use `classical:planet-house-assoc:Rahu` / `Ketu` or `classical:house-malefic-aspect` for Rahu/Ketu, and `classical:house-benefic-influence` for benefic influence on a house).

### E. Cross-Chart & Transit Fields (`xchart:*`, `classical:transit:*`)
- `xchart:<LeftChart>:<RightChart>:<op>:<Subject>`: Compare a planet or lord (`"Mars"`, `"L6"`, etc.) in `<LeftChart>` (e.g., `"T1"` Transit) against `<RightChart>` (e.g., `"D1"` Natal). Supported ops: `in-house`, `from-lagna`, `from-ch`, `from-<Planet>` (`from-Sun`..`from-Ketu`), `from-L<1..12>`, `from-H<1..12>`, `aspects-house`, `conj-house`, `aspects-planet`, `aspects-lord`, `conj-planet`, `conj-lord`. Example: `{ "field": "xchart:D1:D1:from-Sun:Mercury", "value": 2, "negate": false }`.
- `classical:transit:tara` (`1`–`9`), `classical:transit:vara` (`0`–`6`), `classical:transit:tithi` (`1`–`30`), `classical:transit:nakshatra` (`1`–`27`).
- `classical:transit:vedha:<Planet>` (`"Sun"`..`"Ketu"`): `"vedha" | "vama-vedha" | "none"`.

### F. Classical Yogas, Nabhasa, Gulika, Varga Amsas & Dynamic Fields (`classical:*`)
| Field Key Pattern | Meaning | `value` Type |
| :--- | :--- | :--- |
| `classical:nabhasa:occupied-signs` | Count of distinct signs occupied by 7 planets (`Sun..Saturn`) | `1`–`7` |
| `classical:nabhasa:modality` | Asraya Yoga (all 7 planets in one modality) | `"movable" \| "fixed" \| "common"` |
| `classical:nabhasa:pattern` | Akriti Yoga pattern | `"yupa" \| "ishu" \| "sakti" \| "danda" \| "nav" \| "kuta" \| "chhatra" \| "chapa" \| "ardha-chandra" \| "chakra" \| "samudra" \| "gada" \| "sakata-nabhasa" \| "vihaga" \| "vajra" \| "yava" \| "sringhataka" \| "hala" \| "kamala" \| "vapee"` |
| `classical:malika:from-house` | All 7 planets in 7 contiguous houses starting from House | `1`–`12` |
| `classical:birth:day-night` | Day birth (Sun in H7–H12) or Night birth (Sun in H1–H6) | `"day" \| "night"` |
| `classical:moon:paksha` | Lunar phase / Paksha | `"waxing" \| "waning" \| "full"` |
| `classical:lagna:rashi` | Lagna Rashi (`1` = Mesha .. `12` = Meena) | `1`–`12` |
| `classical:lagna:modality` | Lagna sign modality | `"movable" \| "fixed" \| "common"` |
| `classical:planet-degree:<Planet>` | Degree integer inside sign (`Sun..Saturn`) | `0`–`29` |
| `classical:gulika:house` | Gulika (Mandi) placed in House | `1`–`12` |
| `classical:gulika:conj-planet` | Gulika conjoined with Planet | `"Sun"`..`"Ketu"` |
| `classical:gulika:conj-lord` | Gulika conjoined with Bhava Lord | `1`–`12` |
| `classical:varga-amsa:planet:<Planet>` / `:lord:<H>` | Shodashavarga (16-varga) own/exalted count tier | `"parijatamsa" \| "uttamamsa" \| "gopuramsa" \| "simhasanamsa" \| "parvatamsa" \| "vaiseshikamsa"` |
| `classical:d60-amsa:planet:<Planet>` / `:lord:<H>` | D60 Shashtiamsa quality or named amsa | `"benefic" \| "cruel" \| "mrudwamsa" \| "preta-puriha"` |
| `classical:d9-lord:house:<Subj>` | House in D1 of the D9-sign lord of `Subj` (`Sun..Saturn`, `L1..L11`) | `1`–`12` |
| `classical:d9-lord:dignity:<Subj>` | Dignity of the D9-sign lord of `Subj` | `"own" \| "exalted" \| "debilitated" \| "friendly"` |
| `classical:d9-lord:conj-lord:<Subj>` | D9-sign lord of `Subj` conjoined with Bhava Lord | `1`–`12` |
| `classical:d9-sign:quality:<Subj>` | D9 sign quality of `Subj` (`Sun..Saturn`, `L1..L12`) | `"benefic" \| "cruel" \| "movable" \| "fixed" \| "common" \| "own-exalted-friendly"` |
| `classical:arudha:al-a12-conj` | Arudha Lagna (`AL`) & Arudha Dwadasa (`A12`) lords conjoined | `"yes"` |
| `classical:papakartari:planet:<Planet>` / `:lord:<H>` | Hemmed between malefics in 2nd & 12th signs | `"yes"` |
| `classical:count:exalted-or-own-kendra` | Min count of 7 planets in own/exalted sign in kendras | `1`–`7` |
| `classical:count:exalted` | Min count of exalted planets (`Sun..Saturn`) | `1`–`7` |
| `classical:count:digbala` | Min count of planets with Digbala | `1`–`7` |
| `classical:dynamic:debil-exalted-d9` | Any debilitated planet exalted in D9 | `"yes"` |
| `classical:dynamic:debil-retro-or-dispositor-kendra` | Debilitated planet retrograde or dispositor in kendra | `"yes"` |
| `classical:dynamic:exalted-d9-lord-kendra-trikona` | Exalted planet's D9-lord strong in kendra/trikona | `"yes"` |
| `classical:chain:<name>` | Classical multi-step Yoga chain (`pushkala`, `parijatha`, `swaveerya-2`, `anthya-dhana`, `balya-dhana`, `yuddha-praveena`, `matrunasa-2`, `vahana-2`) | `"yes"` |

---

## 5. Section Headers & Card Ordering (`resultHeaders` & `resultOrder`)

You can organize the generated results into clean, topic-appropriate sections using `resultHeaders` and `resultOrder` inside `conditions`:

- **`resultHeaders`**: Array of header objects:
  ```json
  { "id": "header:unique-id", "title": "Section Title", "level": 2, "reference": "Optional Grantha / Note" }
  ```
  - `id`: Must be unique and start with `"header:"` (e.g., `"header:lagna-strength"`).
  - `level`: `1` (H1), `2` (H2), `3` (H3, default), or `4` (H4).
  - `reference` (optional): Displayed beside/below the header.
- **`resultOrder`**: Array of IDs controlling the exact top-to-bottom display order of headers and cards:
  - Header ID: `"header:<unique-id>"`
  - Custom Rule ID: `"custom-<rule.id>"` (e.g., `"custom-rajayoga-rule-1"`)
  - Bhava Rule ID: `"bhava-<bhavaKey>"` (e.g., `"bhava-lord_placement:1:require"`)
  *(Any items not listed in `resultOrder` will appear after the ordered items.)*
- **`resultCardMeta`**: Optional per-card metadata keyed by `"custom-<rule.id>"` / `"bhava-<bhavaKey>"`:
  - `customTitle` (optional): Display title override. **IMPORTANT:** For `custom-*` rules, **omit `customTitle`** if it is the same as `customRule.name` — the UI already displays `customRule.name` as the card title, and repeating it in `customTitle` causes the title to appear twice on the card. Only set `customTitle` when overriding a `bhava-*` title or giving a different short heading.
  - `reference`: Classical source / Shloka reference
  - `explanation`: Astrological Phala / research note
  - `polarity`: `"favourable" | "challenging" | "neutral"` (controls outcome badge/border color: `favourable` → PASS Green / FAIL Red; `challenging` → PASS Red / FAIL Green; `neutral` → PASS/FAIL Yellow; omitted → Ash background).

---

## 6. Importable Profile Backup JSON Template

Gemini can output this exact JSON structure, which you can import directly via **Profile → + Manage → Import Profile Code** (or **Import Profile (JSON)**):

```json
{
  "type": "jataka-analyzer-single-profile",
  "version": 1,
  "topicId": "general",
  "topicLabel": "General",
  "profile": {
    "id": "profile-custom-1",
    "label": "Rajayoga Check"
  },
  "conditions": {
    "tithi": false,
    "vara": false,
    "nakshatra": false,
    "yoga": false,
    "karana": false,
    "gajakesariYoga": true,
    "vargottamaLagna": true,
    "bhavaRules": {
      "lord_placement:1:require": { "enabled": true, "houses": [1, 4, 5, 7, 9, 10] }
    },
    "resultHeaders": [
      { "id": "header:lagna-foundation", "title": "1. Lagna & Kendra-Trikona Foundation", "level": 2 },
      { "id": "header:classical-yogas", "title": "2. Classical Rajayoga Combinations", "level": 2, "reference": "BPHS Ch. 41" }
    ],
    "resultOrder": [
      "header:lagna-foundation",
      "bhava-lord_placement:1:require",
      "header:classical-yogas",
      "custom-rajayoga-rule-1"
    ],
    "resultCardMeta": {
      "custom-rajayoga-rule-1": {
        "customTitle": "Dharma-Kendra Rajayoga",
        "reference": "BPHS (Laghu Parashari) — 9th & 10th/Kendra-Trikona association produces Rajayoga.",
        "explanation": "Bestows fortune, leadership, ethical authority, and steady rise in status and prosperity.",
        "polarity": "favourable"
      }
    },
    "customRuleIds": ["rajayoga-rule-1"]
  },
  "customRules": [
    {
      "id": "rajayoga-rule-1",
      "name": "9th Lord in Kendra or Trikona",
      "events": ["general"],
      "groups": [
        {
          "mode": "any",
          "clauses": [
            { "field": "bhava:lord_placement:9:require", "value": 1, "negate": false },
            { "field": "bhava:lord_placement:9:require", "value": 4, "negate": false },
            { "field": "bhava:lord_placement:9:require", "value": 5, "negate": false },
            { "field": "bhava:lord_placement:9:require", "value": 7, "negate": false },
            { "field": "bhava:lord_placement:9:require", "value": 9, "negate": false },
            { "field": "bhava:lord_placement:9:require", "value": 10, "negate": false }
          ]
        }
      ]
    }
  ]
}
```
