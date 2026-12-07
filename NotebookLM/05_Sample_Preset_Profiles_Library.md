# Sample Ready-to-Import Preset Profiles Library

> **Purpose of this document:** Complete, valid JSON examples for **Jataka-Analyzer**, **Match-Finder**, and **Muhurtha-Finder** that students and teachers can import directly or use as templates in NotebookLM to generate new profiles.

---

## 1. Jataka-Analyzer — Career Strength Profile (`jataka-analyzer-single-profile`)

```json
{
  "type": "jataka-analyzer-single-profile",
  "version": 1,
  "topicId": "career",
  "topicLabel": "Career",
  "profile": {
    "id": "career-strength-sample",
    "label": "Career Strength Check"
  },
  "conditions": {
    "vargottamaLagna": true,
    "gajakesariYoga": true,
    "shadbalaLagnaLord": true,
    "sav10th28": true,
    "sav11th28": true,
    "transitGuruFavorable": true,
    "mdLordNotDusthana": true,
    "customRuleIds": ["rule-l10-kendra"]
  },
  "customRules": [
    {
      "id": "rule-l10-kendra",
      "name": "10th Lord in Kendra or Trikona",
      "events": ["career"],
      "groups": [
        {
          "mode": "any",
          "clauses": [
            { "field": "bhava:placement:L10:require", "value": 1, "negate": false },
            { "field": "bhava:placement:L10:require", "value": 4, "negate": false },
            { "field": "bhava:placement:L10:require", "value": 7, "negate": false },
            { "field": "bhava:placement:L10:require", "value": 10, "negate": false },
            { "field": "bhava:placement:L10:require", "value": 5, "negate": false },
            { "field": "bhava:placement:L10:require", "value": 9, "negate": false }
          ]
        }
      ]
    }
  ]
}
```

---

## 2. Match-Finder — Balanced Classical Profile (`match-finder-profile`)

```json
{
  "type": "match-finder-profile",
  "version": 1,
  "exportedAt": "2026-12-07T00:00:00.000Z",
  "profile": {
    "id": "balanced-classical-sample",
    "name": "Balanced Classical (18+ Gunas)",
    "classicalSource": "Standard Ashtakuta + Kuja Dosha Exceptions",
    "description": "Checks 18+ Ashtakuta score, Nadi/Bhakoota with exceptions, Rajju/Vedha, and balanced Kuja Dosha.",
    "rules": {
      "minAshtakutaScore": 18,
      "enabledKutas": {
        "Nadi": true,
        "Rashi": true,
        "Gana": true,
        "Maitri": true,
        "Yoni": true,
        "Tara": true,
        "Vashya": true,
        "Varna": true,
        "Rajju": true,
        "Vedha": true,
        "Mahendra": false,
        "StreeDeergha": false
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

## 3. Muhurtha-Finder — Gruhapravesha Profile (`muhurtha-single-profile`)

```json
{
  "type": "muhurtha-single-profile",
  "version": 1,
  "bhavaRuleVersion": 2,
  "event": "gruhapravesha",
  "eventLabel": "Gruhapravesha",
  "profile": {
    "id": "gruhapravesha-clean-sample",
    "label": "Gruhapravesha Standard"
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
      "empty": { "enabled": true, "houses": [8] }
    },
    "customRules": []
  }
}
```
