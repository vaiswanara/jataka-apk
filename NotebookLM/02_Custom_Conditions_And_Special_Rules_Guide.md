# Custom Conditions, Special Rules & Profile JSON Guide

> **Purpose of this document:** Complete reference for writing **Custom Conditions**, understanding **Special Conditions**, and building/importing **Profile JSON** files for **Jataka-Analyzer**, **Match-Finder**, and **Muhurtha-Finder**.

---

## 1. Custom Condition Formula Syntax

Custom conditions work in **Jataka Analyzer**, **Match Finder**, **Muhurtha Finder**, and **SSH Terminal**.

### 1.1 Logical Combinators
* **AND:** `AND` or `&&` (uppercase `AND`, e.g., `Gu in H1 AND Sk in H7`)
* **OR:** `OR` or `||` (uppercase `OR`, e.g., `Gu in H1 OR Sk in H1`)
* *Tip:* A chart prefix on the first `OR` atom (e.g., `D9: Gu in H1 OR Sk in H1`) automatically applies to following `OR` atoms that omit a prefix.

### 1.2 Chart Prefixes & Cross-Chart Dot Notation
* **Natal Charts:** `D1`, `D2`, `D3`, `D4`, `D7`, `D9`, `D10`, `D12`, `D16`, `D24`, `D30`, `D60`
* **Transit Charts:** `T1`, `T2`, `T3`, `T4`, `T7`, `T9`, `T10`, `T12`, `T16`, `T24`, `T30`, `T60`
* **Prashna Charts:** `P1`, `P2`, `P3`, `P4`, `P7`, `P9`, `P10`, `P12`, `P16`, `P24`, `P30`, `P60`
* **Clause Prefix:** `[D9] <clause>` or `D9: <clause>` (omitting prefix defaults to `D1`).
* **Dot Notation (Cross-Chart):** `<chart>.<token>` where `<chart>` is `N` or `D` (`D1`), `T` (`T1`), `P` (`P1`), or `[DTP]<number>`.
  * Example: `T.Gu in N.H5` (Transit Jupiter in Natal 5th House)
  * Example: `T9.Gu aspects D9.Sk` (Transit D9 Jupiter aspects Natal D9 Venus)

### 1.3 Token Aliases (Case-Insensitive)
* **Planets:**
  * Sun: `su`, `sun`, `surya`
  * Moon: `ch`, `mo`, `moon`, `chandra`
  * Mars: `ku`, `ma`, `mars`, `kuja`, `mangala`
  * Mercury: `bu`, `me`, `mercury`, `budha`
  * Jupiter: `gu`, `ju`, `jupiter`, `guru`
  * Venus: `sk`, `ve`, `venus`, `shukra`, `sukra`
  * Saturn: `sa`, `saturn`, `shani`, `sani`
  * Rahu: `ra`, `rahu`
  * Ketu: `ke`, `ketu`
* **Houses:** `H1` to `H12`
* **Rashis (Signs):** `R1` (Mesha/Aries) to `R12` (Meena/Pisces)
* **Bhava Lords:** `L1` (1st lord) to `L12` (12th lord)

### 1.4 Supported Clause Forms & Examples

| Category | Syntax | Examples |
| :--- | :--- | :--- |
| **Placement** | `<Planet\|Lord> in\|notin\|not in <H1..H12 \| R1..R12>` | `Gu in H1`, `L10 in H10`, `Sa notin H7`, `L9 in R9` |
| **Aspect (Drishti)** | `<Planet\|Lord> aspects\|aspect\|notaspects\|not aspects <H1..H12 \| R1..R12 \| L1..L12 \| Planet>` | `Gu aspects H5`, `L1 notaspects H8`, `Sa aspects Mo` |
| **Conjunction (Yuti)** | `<Planet\|Lord> conjunct\|conj\|with\|noconjunct\|not conjunct <H1..H12 \| L1..L12 \| Planet>` | `L1 conjunct L9`, `Gu with Ch`, `Sk noconjunct Sa` |
| **Parivartana (Exchange)** | `exchange\|parivartana [between] L<x> and\|&\|with L<y>` | `parivartana between L1 and L9`, `exchange L7 with L10` |
| **Association / PAC** | `association\|pac\|relation [between] <A> and\|&\|with <B>` | `pac between L9 and L10`, `association L1 with Gu` |
| **Reference Anchor** | `<Planet> from <JR\|JL\|TR\|TL\|PR\|PL\|Ch\|Moon> in\|notin H<1..12>` | `T.Gu from Ch in H5`, `T1.Gu from D9.Ch in H9` |
| **Dasha Period** | `MD\|AD\|PD is\|in\|is not\|notin <Planet\|Lx>` | `MD in Gu`, `AD notin L6`, `PD is Sk` |
| **Dasha MD-AD Pair** | `MD-AD [of] L<x> and\|& L<y>` | `MD-AD of L1 and L10` |
| **SAV Comparison** | `SAV H<x> > H<y>` | `SAV H11 > H12` |
| **Dignity / State** | `<Lord\|Planet> is [not] <state>` | `L1 is Strong`, `Gu is Exalted`, `Sa is Retrograde`, `Bu is not Combust`, `Sk is Own sign` |
| **Maitri (Friendship)** | `<Lord\|Planet> is [not] <maitri>` | `L7 is Great Friend`, `Gu is Mitra`, `Ma is not Enemy` |
| **Transit Panchanga** | `Tara\|Vara\|Tithi\|Nakshatra is\|in\|notin <value>` | `Tara in good`, `Tara is Sampat`, `Vara in Thursday`, `Nakshatra notin Ashwini` |

*Valid Dignity/Strength/Maitri States:*
* **Strength (Lords only):** `Strong`, `Weak`
* **Dignity (excluding Rahu/Ketu):** `Own` / `Own sign` / `Swakshetra`, `Exalted` / `Uccha`, `Debilitated` / `Neecha`, `Combust` / `Astangata`, `Retrograde` / `Vakri`
* **Panchadha Maitri:** `Great Friend` (`GF`), `Friendly` / `Friend` (`F` / `Mitra`), `Neutral` (`N` / `Sama`), `Enemy` (`E` / `Shatru`), `Great Enemy` (`GE`)
* **Natural Maitri:** `Natural Friend` (`NatFriend` / `NF`), `Natural Neutral` (`NatNeutral` / `NN`), `Natural Enemy` (`NatEnemy` / `NE`)

---

## 2. Special Conditions & Profile JSON Schemas

### 2.1 Jataka-Analyzer (`jataka-analyzer`)
* **Built-in Special Condition Flags (`conditions` object):**
  * **Yogas & Lagna:** `balarishta`, `nakshatraPadaDosha`, `vargottamaLagna`, `shubhaKartariLagna`, `noPapaKartariLagna`, `gajakesariYoga`, `budhadityaYoga`, `panchaMahapurusha`, `noKemadruma`, `neechaBhanga`, `noGrahaYuddha`
  * **D9 Navamsha:** `d9BeneficsKendra`, `d9LagnaLordKendraTrikona`, `d9MoonKendraTrikona`, `pushkaraNavamshaLagna`, `pushkaraNavamshaBenefics`
  * **Shadbala:** `shadbalaLagnaLord`
  * **Transit (Gochara):** `transitGuruFavorable`, `transitShaniFavorable`, `noSadeSati`, `noAshtamaShani`, `doubleTransitLagna`, `doubleTransit10th`, `doubleTransit7th`
  * **Vimshottari Dasha:** `mdLordKendraTrikona`, `adLordKendraTrikona`, `mdLordNotDusthana`, `adLordNotDusthana`, `mdBenefic`, `mdAdMutualKendraTrikona`
  * **Ashtakavarga:** `savLagna28`, `sav10th28`, `sav11th28`, `bavLagnaLord4`, `bavGuru4`, `bavMoon4`, `bavDebilitated4`, `savKendraGtDusthana`, `savTrikonaGtDusthana`, `sav1Gt6`, `sav11Gt12`

* **Single-Profile JSON Schema (`type: "jataka-analyzer-single-profile"`):**
```json
{
  "type": "jataka-analyzer-single-profile",
  "version": 1,
  "topicId": "career",
  "topicLabel": "Career",
  "profile": {
    "id": "govt-job-sample",
    "label": "Government Job Check"
  },
  "conditions": {
    "vargottamaLagna": true,
    "gajakesariYoga": true,
    "shadbalaLagnaLord": true,
    "sav10th28": true,
    "customRuleIds": ["rule-sun-10th"]
  },
  "customRules": [
    {
      "id": "rule-sun-10th",
      "name": "Sun or L10 in 10th/Kendra",
      "events": ["career"],
      "groups": [
        {
          "mode": "any",
          "clauses": [
            { "field": "bhava:placement:Sun:require", "value": 10, "negate": false }
          ]
        }
      ]
    }
  ]
}
```

---

### 2.2 Match-Finder (`match-finder`)
* **Single-Profile JSON Schema (`type: "match-finder-profile"`):**
```json
{
  "type": "match-finder-profile",
  "version": 1,
  "exportedAt": "2026-12-07T00:00:00.000Z",
  "profile": {
    "id": "strict-classical",
    "name": "Strict Classical Match",
    "classicalSource": "Brihat Parashara & Muhurtha Chintamani",
    "description": "Requires 18+ Gunas, Nadi/Bhakoota/Gana/Rajju/Vedha pass, and Kuja Dosha balance.",
    "rules": {
      "minAshtakutaScore": 18,
      "enabledKutas": {
        "Nadi": true, "Rashi": true, "Gana": true, "Maitri": true,
        "Yoni": true, "Tara": true, "Vashya": true, "Varna": true,
        "Rajju": true, "Vedha": true, "Mahendra": false, "StreeDeergha": false
      },
      "requireNadiPass": true,
      "allowAmshaNadiException": true,
      "requireBhakootaPass": true,
      "allowBhakootaException": true,
      "requireGanaPass": true,
      "requireRajjuPass": true,
      "requireVedhaPass": true,
      "checkKujaDosha": true,
      "kujaConfig": {
        "enabled": true,
        "checkLagna": true,
        "lagnaHouses": [2, 4, 7, 8, 12],
        "checkMoon": true,
        "moonHouses": [2, 4, 7, 8, 12],
        "checkVenus": false,
        "venusHouses": [2, 4, 7, 8, 12],
        "allowExceptions": true
      },
      "requireKujaDoshaBalance": true,
      "checkLagnaLordMaitri": true,
      "checkLagnaRelation": false,
      "checkSeventhLordDignity": true
    },
    "brideBhavaRules": {},
    "groomBhavaRules": {},
    "bothBhavaRules": {},
    "customRules": []
  }
}
```

---

### 2.3 Muhurtha-Finder (`muhurtha-finder`)
* **Single-Profile JSON Schema (`type: "muhurtha-single-profile"`):**
```json
{
  "type": "muhurtha-single-profile",
  "version": 1,
  "bhavaRuleVersion": 2,
  "event": "marriage",
  "eventLabel": "Marriage",
  "profile": {
    "id": "standard-marriage",
    "label": "Standard Marriage Muhurtha"
  },
  "conditions": {
    "masa": true,
    "tithi": true,
    "vara": true,
    "nakshatra": true,
    "yoga": true,
    "karana": true,
    "dagdhaTithi": false,
    "taraBala": true,
    "chandraBala": true,
    "guruBala": true,
    "rahuKalam": true,
    "yamagandam": true,
    "durmuhurtham": true,
    "gulikaKalam": true,
    "varjyam": true,
    "sankrantiDosha": true,
    "kruraMuhurtha": true,
    "asthangatha": true,
    "lagnaPapaKartari": true,
    "chandraIn6812": true,
    "vargottamaLagna": false,
    "options": {
      "taraBala": [1, 2, 4, 6, 8, 9]
    },
    "bhavaRules": {
      "empty": { "enabled": true, "houses": [7, 8] }
    },
    "customRules": []
  }
}
```
*Additional Lagna Dosha Flags:* `chandraPapaKartari`, `ashtamasthaKuja`, `ashtamaLagnaDoshamu`, `bhriguShatka`, `lagnaSandhi`, `gandantaMoon`, `lagnaGandanta`, `grahanam`, `grahanaUtpataDosha`.
