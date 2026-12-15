import { useEffect, useState } from "react";
import { X, HelpCircle } from "lucide-react";

type HelpLang = "en" | "kn" | "te";

interface GuideSection {
  title: string;
  items: string[];
}

interface GuideContent {
  heading: string;
  intro: string;
  sections: GuideSection[];
  tipTitle: string;
  tips: string[];
  closeLabel: string;
}

const HELP_CONTENT: Record<HelpLang, GuideContent> = {
  en: {
    heading: "Advanced Jataka — Complete User Guide",
    intro:
      "Advanced Jataka brings high-precision astronomical data, all 20 divisional charts, shadow/sub-planets, Panchadasha Muhurthas, 24-hour Hora timelines, and AI-ready exports into one workspace.",
    sections: [
      {
        title: "1. Date, Time & Location Controls (Top Bar)",
        items: [
          "Date & Time (24-hr): Enter any birth, event, or muhurtha date and time. Click 'Now' anytime to jump to the current moment.",
          "Place (Open Maps): Click the location button to search any city/village on Open Maps. Latitude, Longitude, Altitude (m), and date/time-accurate TZ Offset (hrs) fill automatically.",
          "Coords & Ayanamsha (Collapsible): Click 'Coords & Ayanamsha' to manually adjust Latitude, Longitude, Altitude, TZ Offset, or switch Ayanamsha (Lahiri, Raman, KP, True Citra).",
          "Export JSON: One-click button in the header downloads the complete horoscope JSON payload from any tab.",
        ],
      },
      {
        title: "2. Tab 1 — Panchangam & Hora",
        items: [
          "Calendar Header: Displays Saka Samvat, Kali Year, Ayana, Ritu, Surya Masa, Chandra Masa (with Adhika Masa badge), Sunrise, Sunset, Moonrise, Moonset, Dinamana, and Ratrimana.",
          "7 Muhurtha Windows & Day Transitions: Shows exact start/end timings for key muhurtha windows plus Tithi, Nakshatra Pada, Yoga, and Karana ending times.",
          "30 Panchadasha Muhurthas: Lists all 30 daytime/nighttime muhurthas with their lord and Auspicious / Inauspicious status.",
          "24-Hour Hora Sequence: Toggle between Equal and Unequal Hora modes to check the ruling planet for every hour of the day.",
          "Ascendant (Lagna) Changes: Shows when each Lagna rashi ends across the day for quick muhurtha timing.",
        ],
      },
      {
        title: "3. Tab 2 — 20-Varga & Ephemeris",
        items: [
          "D1 & 20-Varga Switcher: Styled identically to the Jataka page. D1 (Birth Chart) sits on the left; D9 (Navamsha) opens on the right. Click the center gear icon to switch across all 20 vargas (D1 to D60).",
          "Chart Overlays: Toggle Outer Planets (Ur, Ne, Pl), Upagrahas (9), and Aprakasha (5). Houses automatically stay square and wrap planets neatly.",
          "Vargottama / Multi-Varga Alignment: Instantly spot D9 Vargottama planets and count how many of the 20 vargas each planet shares with D1.",
          "Full 6-Component Ephemeris (D1): Inspect Longitude, Latitude, Distance (AU), Longitude Speed, Latitude Speed, Distance Speed, and Direct/Retrograde status.",
        ],
      },
      {
        title: "4. Tab 3 — Upagraha & Aprakasha",
        items: [
          "9 Upagrahas (Sub-Planets): Exact rashi, degree, and house for Kaala, Mrityu, Arthaprahaara, Yamaghantaka, Gulika, Maandi, Praanapada, Kodanda, and Paridhi.",
          "5 Aprakasha Grahas (Shadow Points): Positions for Dhuma, Vyatipata, Parivesha, Indrachapa, and Upaketu.",
          "Sensitivity & BTR Highlights: Quick cards for Gulika, Maandi, and Praanapada — ideal for Birth Time Rectification (BTR) checks.",
        ],
      },
      {
        title: "5. Tab 4 — JSON Export & AI Payload",
        items: [
          "Compact AI Prompt Export: Choose Jataka, Match, or Muhurtha mode to build a clean, token-friendly prompt instead of raw JSON.",
          "Language & Detail Level: Select reply language (English, Telugu, Kannada, Hindi, or Simple Layman) and depth (Short, Standard, Deep).",
          "Focus Topics & Section Toggles: Pick topics (Career, Marriage, Health, etc.) and toggle Vargas, Vargottama, Upagrahas, Ephemeris, or Outer Planets.",
          "Dual-Profile Picker (Match Mode): Select Person 2 from your saved Profiles to generate a combined two-person compatibility prompt in one click.",
          "Custom Question & Export: Add any specific question, view live word/token count, copy or download as .md, or use one-click Copy & Open for ChatGPT, Gemini, Claude, and NotebookLM.",
        ],
      },
    ],
    tipTitle: "Pro Tips",
    tips: [
      "NotebookLM Workflow: Download the .md prompt (or Export JSON) and upload it into NotebookLM alongside your astrology reference books to ask deep cross-referenced questions.",
      "Exact Match Check: Turn off Outer Planets and Upagrahas in Tab 2 to verify 100% identical D1–D60 placements with the standard Jataka page.",
      "BTR Check: Adjust birth time by ±1 to ±2 minutes and observe changes in Praanapada, Gulika, Maandi, and D60.",
    ],
    closeLabel: "Close",
  },
  kn: {
    heading: "ಅಡ್ವಾನ್ಸ್‌ಡ್ ಜಾತಕ — ಸಂಪೂರ್ಣ ಬಳಕೆದಾರ ಮಾರ್ಗದರ್ಶಿ",
    intro:
      "ಅಡ್ವಾನ್ಸ್‌ಡ್ ಜಾತಕ ಪುಟವು ನಿಖರವಾದ ಖಗೋಳ ದತ್ತಾಂಶ, ಎಲ್ಲಾ 20 ವರ್ಗ ಚಕ್ರಗಳು, ಉಪಗ್ರಹಗಳು, ಅಪ್ರಕಾಶ ಗ್ರಹಗಳು, ಪಂಚದಶ ಮುಹೂರ್ತಗಳು, 24 ಗಂಟೆಗಳ ಹೋರಾ ವಿವರಗಳು ಮತ್ತು AI ಪ್ರಾಂಪ್ಟ್/JSON ರಫ್ತು ಸೌಲಭ್ಯಗಳನ್ನು ಒಂದೇ ಕಡೆ ನೀಡುತ್ತದೆ.",
    sections: [
      {
        title: "1. ದಿನಾಂಕ, ಸಮಯ ಮತ್ತು ಸ್ಥಳ ನಿಯಂತ್ರಣಗಳು (ಮೇಲಿನ ಬಾರ್)",
        items: [
          "Date & Time (24-hr): ಜನ್ಮ, ಘಟನೆ ಅಥವಾ ಮುಹೂರ್ತದ ದಿನಾಂಕ ಮತ್ತು ಸಮಯವನ್ನು ನಮೂದಿಸಿ. ಪ್ರಸ್ತುತ ಸಮಯಕ್ಕೆ ಹೋಗಲು 'Now' ಬಟನ್ ಒತ್ತಿ.",
          "Place (Open Maps): ಓಪನ್ ಮ್ಯಾಪ್ಸ್‌ನಲ್ಲಿ ಯಾವುದೇ ನಗರ ಅಥವಾ ಗ್ರಾಮವನ್ನು ಹುಡುಕಲು ಸ್ಥಳದ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ. ಅಕ್ಷಾಂಶ (Latitude), ರೇಖಾಂಶ (Longitude), ಎತ್ತರ (Altitude) ಮತ್ತು ಸರಿಯಾದ TZ Offset ತಾನಾಗಿಯೇ ಭರ್ತಿಯಾಗುತ್ತವೆ.",
          "Coords & Ayanamsha (ಮಡಚಬಹುದಾದ ವಿಭಾಗ): 'Coords & Ayanamsha' ಕ್ಲಿಕ್ ಮಾಡಿ ನಿರ್ದೇಶಾಂಕಗಳು, ಸಮಯ ವಲಯ ಅಥವಾ ಅಯನಾಂಶವನ್ನು (Lahiri, Raman, KP, True Citra) ಬದಲಾಯಿಸಬಹುದು.",
          "Export JSON: ಯಾವುದೇ ಟ್ಯಾಬ್‌ನಿಂದಲೂ ಒಂದೇ ಕ್ಲಿಕ್‌ನಲ್ಲಿ ಸಂಪೂರ್ಣ ಜಾತಕದ JSON ಫೈಲ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಬಹುದು.",
        ],
      },
      {
        title: "2. ಟ್ಯಾಬ್ 1 — Panchangam & Hora",
        items: [
          "Calendar Header: ಶಕ ಸಂವತ್ಸರ, ಕಲಿ ವರ್ಷ, ಅಯನ, ಋತು, ಸೂರ್ಯ ಮಾಸ, ಚಂದ್ರ ಮಾಸ (ಅಧಿಕ ಮಾಸದ ಸೂಚನೆಯೊಂದಿಗೆ), ಸೂರ್ಯೋದಯ/ಸೂರ್ಯಾಸ್ತ, ಚಂದ್ರೋದಯ/ಚಂದ್ರಾಸ್ತ, ದಿನಮಾನ ಮತ್ತು ರಾತ್ರಿಮಾನ ವಿವರಗಳು.",
          "7 Muhurtha Windows & Day Transitions: ಪ್ರಮುಖ 7 ಮುಹೂರ್ತ ಸಮಯಗಳು ಹಾಗೂ ತಿಥಿ, ನಕ್ಷತ್ರ ಪಾದ, ಯೋಗ, ಕರಣ ಅಂತ್ಯ ಸಮಯಗಳು.",
          "30 Panchadasha Muhurthas: 30 ಮುಹೂರ್ತಗಳು, ಅವುಗಳ ಅಧಿಪತಿಗಳು ಹಾಗೂ ಶುಭ/ಅಶುಭ ಸ್ಥಿತಿ.",
          "24-Hour Hora Sequence: Equal ಮತ್ತು Unequal ಹೋರಾ ಆಯ್ಕೆಗಳೊಂದಿಗೆ ದಿನದ ಪ್ರತಿ ಗಂಟೆಯ ಹೋರಾಧಿಪತಿಯನ್ನು ನೋಡಬಹುದು.",
          "Ascendant (Lagna) Changes: ದಿನವಿಡೀ ಲಗ್ನ ರಾಶಿ ಯಾವ ಸಮಯದಲ್ಲಿ ಬದಲಾಗುತ್ತದೆ ಎಂಬುದರ ಪಟ್ಟಿ.",
        ],
      },
      {
        title: "3. ಟ್ಯಾಬ್ 2 — 20-Varga & Ephemeris",
        items: [
          "D1 & 20-Varga ಸ್ವಿಚರ್: ಜಾತಕ ಪುಟದಂತೆಯೇ ಎಡಭಾಗದಲ್ಲಿ D1 (Birth Chart), ಬಲಭಾಗದಲ್ಲಿ D9 (Navamsha) ಇರುತ್ತದೆ. ಮಧ್ಯದ ಗೇರ್ (⚙) ಬಟನ್ ಒತ್ತಿ D1 ರಿಂದ D60 ವರೆಗಿನ ಎಲ್ಲಾ 20 ವರ್ಗಗಳನ್ನು ಬದಲಾಯಿಸಬಹುದು.",
          "Chart Overlays: Outer Planets (Ur, Ne, Pl), Upagrahas (9), Aprakasha (5) ಆನ್/ಆಫ್ ಮಾಡಬಹುದು. ಎಷ್ಟು ಗ್ರಹಗಳಿದ್ದರೂ ಮನೆಗಳ ಆಕಾರ ಬದಲಾಗುವುದಿಲ್ಲ.",
          "Vargottama / Multi-Varga Alignment: D9 ವರ್ಗೋತ್ತಮ ಗ್ರಹಗಳು ಮತ್ತು 20 ವರ್ಗಗಳಲ್ಲಿ D1 ರಾಶಿಯೊಂದಿಗೆ ಎಷ್ಟು ಬಾರಿ ಹೊಂದಾಣಿಕೆಯಾಗಿದೆ ಎಂಬುದನ್ನು ತಕ್ಷಣ ತಿಳಿಯಬಹುದು.",
          "Full 6-Component Ephemeris (D1): ರೇಖಾಂಶ, ಅಕ್ಷಾಂಶ, ದೂರ (AU), ವೇಗಗಳು ಮತ್ತು ವಕ್ರ/ಮಾರ್ಗಿ ಸ್ಥಿತಿಯ ಪೂರ್ಣ ಪಟ್ಟಿ.",
        ],
      },
      {
        title: "4. ಟ್ಯಾಬ್ 3 — Upagraha & Aprakasha",
        items: [
          "9 ಉಪಗ್ರಹಗಳು: ಕಾಲ, ಮೃತ್ಯು, ಅರ್ಥಪ್ರಹಾರ, ಯಮಘಂಟಕ, ಗುಳಿಕ, ಮಾಂದಿ, ಪ್ರಾಣಪದ, ಕೋದಂಡ, ಪರಿಧಿ — ರಾಶಿ, ಅಂಶ ಮತ್ತು ಭಾವ ವಿವರಗಳು.",
          "5 ಅಪ್ರಕಾಶ ಗ್ರಹಗಳು: ಧೂಮ, ವ್ಯತಿಪಾತ, ಪರಿವೇಷ, ಇಂದ್ರಚಾಪ, ಉಪಕೇತು ಸ್ಥಾನಗಳು.",
          "BTR Highlights: ಜನ್ಮ ಸಮಯ ತಿದ್ದುಪಡಿಗೆ (Birth Time Rectification) ಉಪಯುಕ್ತವಾದ ಗುಳಿಕ, ಮಾಂದಿ ಮತ್ತು ಪ್ರಾಣಪದ ಹೈಲೈಟ್ ಕಾರ್ಡ್‌ಗಳು.",
        ],
      },
      {
        title: "5. ಟ್ಯಾಬ್ 4 — JSON Export & AI Payload",
        items: [
          "Compact AI Prompt Export: Jataka, Match ಅಥವಾ Muhurtha ಮೋಡ್ ಆರಿಸಿ ಸಂಕ್ಷಿಪ್ತ ಮತ್ತು AI ಗೆ ಸುಲಭವಾಗಿ ಅರ್ಥವಾಗುವ ಪ್ರಾಂಪ್ಟ್ ತಯಾರಿಸಬಹುದು.",
          "ಭಾಷೆ ಮತ್ತು ವಿವರ ಮಟ್ಟ: English, తెలుగు, ಕನ್ನಡ, हिन्दी ಅಥವಾ Simple Layman ಭಾಷೆಯನ್ನು ಹಾಗೂ Short / Standard / Deep ಮಟ್ಟವನ್ನು ಆಯ್ಕೆ ಮಾಡಬಹುದು.",
          "Focus Topics & Sections: Career, Marriage, Health ಮುಂತಾದ ವಿಷಯಗಳನ್ನು ಹಾಗೂ ಬೇಕಾದ ವಿಭಾಗಗಳನ್ನು (Vargas, Vargottama, Upagrahas, Ephemeris, Outer Planets) ಆರಿಸಬಹುದು.",
          "Dual-Profile Picker (Match Mode): ಉಳಿಸಿದ ಪ್ರೊಫೈಲ್‌ಗಳಿಂದ Person 2 ಆಯ್ಕೆ ಮಾಡಿ ಇಬ್ಬರ ಹೊಂದಾಣಿಕೆ ಪ್ರಾಂಪ್ಟ್ ಒಂದೇ ಕ್ಲಿಕ್‌ನಲ್ಲಿ ಪಡೆಯಬಹುದು.",
          "ಪ್ರಶ್ನೆ & ರಫ್ತು: ನಿಮ್ಮ ಸ್ವಂತ ಪ್ರಶ್ನೆಯನ್ನು ಸೇರಿಸಿ, .md ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಒಂದೇ ಕ್ಲಿಕ್‌ನಲ್ಲಿ ChatGPT, Gemini, Claude ಮತ್ತು NotebookLM ನಲ್ಲಿ ತೆರೆಯಿರಿ.",
        ],
      },
    ],
    tipTitle: "ಉಪಯುಕ್ತ ಸಲಹೆಗಳು",
    tips: [
      "NotebookLM ಬಳಕೆ: .md ಅಥವಾ JSON ಫೈಲ್ ಅನ್ನು ನಿಮ್ಮ ಜ್ಯೋತಿಷ್ಯ ಪುಸ್ತಕಗಳ ಜೊತೆ NotebookLM ಗೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಆಳವಾದ ಪ್ರಶ್ನೆಗಳನ್ನು ಕೇಳಬಹುದು.",
      "ಹೊಂದಾಣಿಕೆ ಪರೀಕ್ಷೆ: Outer Planets ಮತ್ತು Upagrahas ಆಫ್ ಮಾಡಿದರೆ ಸಾಮಾನ್ಯ ಜಾತಕ ಪುಟದಂತೆಯೇ 100% ಒಂದೇ ರೀತಿಯ D1–D60 ಫಲಿತಾಂಶ ಕಾಣುತ್ತದೆ.",
      "BTR ಪರೀಕ್ಷೆ: ಸಮಯವನ್ನು ±1–2 ನಿಮಿಷ ಬದಲಾಯಿಸಿ ಪ್ರಾಣಪದ, ಗುಳಿಕ, ಮಾಂದಿ ಮತ್ತು D60 ಬದಲಾವಣೆಗಳನ್ನು ಗಮನಿಸಿ.",
    ],
    closeLabel: "ಮುಚ್ಚಿ",
  },
  te: {
    heading: "అడ్వాన్స్‌డ్ జాతక — పూర్తి యూజర్ గైడ్",
    intro:
      "అడ్వాన్స్‌డ్ జాతక పేజీలో ఖచ్చితమైన ఖగోళ డేటా, మొత్తం 20 వర్గ చక్రాలు, ఉపగ్రహాలు, అప్రకాశ గ్రహాలు, పంచదశ ముహూర్తాలు, 24 గంటల హోరా వివరాలు మరియు AI ప్రಾಂప్ట్ / JSON ఎక్స్‌పోర్ట్ ఫీచర్లు ఒకే చోట అందుబాటులో ఉంటాయి.",
    sections: [
      {
        title: "1. తేదీ, సమయం & స్థలం కంట్రోల్స్ (పై బార్)",
        items: [
          "Date & Time (24-hr): ఏదైనా జన్మ, సంఘటన లేదా ముహూర్తం తేదీ మరియు సమయాన్ని ఇవ్వండి. ప్రస్తుత సమయానికి రావడానికి 'Now' బటన్ నొక్కండి.",
          "Place (Open Maps): ఓపెన్ మ్యాప్స్‌లో ఏదైనా ఊరు లేదా నగరాన్ని ఎంచుకోండి. Latitude, Longitude, Altitude (m) మరియు సరైన TZ Offset (hrs) ఆటోమేటిక్‌గా నింపబడతాయి.",
          "Coords & Ayanamsha (Collapsible): 'Coords & Ayanamsha' క్లిక్ చేసి అక్షాంశ/రేఖాంశాలు, ఎత్తు, టైమ్‌జోన్ లేదా అయనాంశాన్ని (Lahiri, Raman, KP, True Citra) మార్చుకోవచ్చు.",
          "Export JSON: ఏ ట్యాబ్‌లో ఉన్నా ఒక్క క్లిక్‌తో పూర్తి జాతక JSON ఫైల్ డౌన్‌లోడ్ చేయవచ్చు.",
        ],
      },
      {
        title: "2. ట్యాబ్ 1 — Panchangam & Hora",
        items: [
          "Calendar Header: శక సంవత్, కలి సంవత్సరం, అయనం, ఋతువు, సూర్య మాసం, చంద్ర మాసం (అధిక మాస సూచనతో), సూర్యోదయం/సూర్యాస్తమయం, చంద్రోదయం/చంద్రాస్తమయం, దినమానం, రాత్రిమానం.",
          "7 Muhurtha Windows & Day Transitions: ముఖ్యమైన 7 ముహూర్త సమయాలు మరియు తిథి, నక్షత్ర పాదం, యోగం, కరణం ముగింపు సమయాలు.",
          "30 Panchadasha Muhurthas: మొత్తం 30 ముహూర్తాల అధిపతులు, ప్రారంభ/ముగింపు సమయాలు, శుభ/అశుభ స్థితి.",
          "24-Hour Hora Sequence: Equal మరియు Unequal విధానాలలో రోజులోని ప్రతి గంటకు హోరాధిపతిని చూడవచ్చు.",
          "Ascendant (Lagna) Changes: ఆ రోజు లగ్న రాశులు మారే సమయాల పూర్తి పట్టిక.",
        ],
      },
      {
        title: "3. ట్యాబ్ 2 — 20-Varga & Ephemeris",
        items: [
          "D1 & 20-Varga Switcher: జాతక పేజీ డిజైన్ ప్రకారమే ఎడమవైపు D1 (Birth Chart), కుడివైపు D9 (Navamsha) ఉంటాయి. మధ్యలో ఉన్న గేర్ (⚙) బటన్ నొక్కి D1 నుండి D60 వరకు 20 వర్గాలను సులభంగా మార్చుకోవచ్చు.",
          "Chart Overlays: Outer Planets (Ur, Ne, Pl), Upagrahas (9), Aprakasha (5) ఆన్/ఆఫ్ చేయవచ్చు. గ్రహాలు ఎక్కువైనా గదుల (houses) ఆకారం మారదు.",
          "Vargottama / Multi-Varga Alignment: D9 వర్గోత్తమ గ్రహాలను మరియు 20 వర్గాలలో D1 రాశితో ఎన్ని సార్లు సరిపోలిందో వెంటనే చూడవచ్చు.",
          "Full 6-Component Ephemeris (D1): Longitude, Latitude, Distance (AU), Speeds మరియు Direct/Retrograde స్థితుల పూర్తి పట్టిక.",
        ],
      },
      {
        title: "4. ట్యాబ్ 3 — Upagraha & Aprakasha",
        items: [
          "9 ఉపగ్రహాలు: కాల, మృత్యు, అర్థప్రహార, యమఘంటక, గుళిక, మాంది, ప్రాణపద, కోదండ, పరిధి — రాశి, డిగ్రీ మరియు భావం.",
          "5 అప్రకాశ గ్రహాలు: ధూమ, వ్యతిపాత, పరివేష, ఇంద్రచాప, ఉపకేతు స్థానాలు.",
          "BTR Highlights: జన్మ సమయ సవరణ (Birth Time Rectification) కోసం గుళిక, మాంది, ప్రాణపద త్వరగా చూసుకోవచ్చు.",
        ],
      },
      {
        title: "5. ట్యాబ్ 4 — JSON Export & AI Payload",
        items: [
          "Compact AI Prompt Export: Jataka, Match లేదా Muhurtha మోడ్ ఎంచుకుని తక్కువ టోకెన్లతో స్పష్టమైన AI ప్రಾಂప్ట్ తయారు చేయవచ్చు.",
          "భాష & వివరాల స్థాయి: English, తెలుగు, ಕನ್ನಡ, हिन्दी లేదా Simple Layman భాషను, అలాగే Short / Standard / Deep స్థాయిని ఎంచుకోవచ్చు.",
          "Focus Topics & Sections: Career, Marriage, Health మొదలైన అంశాలు మరియు కావాల్సిన విభాగాలను (Vargas, Vargottama, Upagrahas, Ephemeris, Outer Planets) ఆన్/ఆఫ్ చేయవచ్చు.",
          "Dual-Profile Picker (Match Mode): సేవ్ చేసిన ప్రొఫైల్స్ నుండి Person 2 ని ఎంచుకుని ఇద్దరి కంబైన్డ్ మ్యాచ్ ప్రಾಂప్ట్ ఒక్క క్లిక్‌లో పొందవచ్చు.",
          "సొంత ప్రశ్న & ఎక్స్‌పోర్ట్: మీ ప్రత్యేక ప్రశ్నను జోడించి, .md డౌన్‌లోడ్ చేయండి లేదా ఒక్క క్లిక్‌తో ChatGPT, Gemini, Claude మరియు NotebookLM లో ఓపెన్ చేయండి.",
        ],
      },
    ],
    tipTitle: "ఉపయోగకరమైన చిట్కాలు",
    tips: [
      "NotebookLM వినియోగం: డౌన్‌లోడ్ చేసిన .md లేదా JSON ఫైల్‌ను మీ జ్యోతిష్య పుస్తకాలతో కలిపి NotebookLM లో ఉంచి లోతైన ప్రశ్నలు అడగవచ్చు.",
      "ఖచ్చితత్వ తనిఖీ: Outer Planets మరియు Upagrahas ఆఫ్ చేస్తే సాధారణ జాతక పేజీతో D1–D60 స్థానాలు 100% సమానంగా కనిపిస్తాయి.",
      "BTR పరీక్ష: జన్మ సమయాన్ని ±1 నుండి ±2 నిమిషాలు మార్చి ప్రాణపద, గుళిక, మాంది మరియు D60 మార్పులను గమనించండి.",
    ],
    closeLabel: "మూసివేయి",
  },
};

interface AdvancedJatakaHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const HELP_LANG_STORAGE_KEY = "ejataka-advanced-help-lang";

function readInitialHelpLang(): HelpLang {
  try {
    const saved = localStorage.getItem(HELP_LANG_STORAGE_KEY);
    if (saved === "en" || saved === "kn" || saved === "te") return saved;
  } catch {
    // ignore storage errors
  }
  return "en";
}

export default function AdvancedJatakaHelpModal({ isOpen, onClose }: AdvancedJatakaHelpModalProps) {
  const [lang, setLang] = useState<HelpLang>(readInitialHelpLang);

  const handleSelectLang = (next: HelpLang) => {
    setLang(next);
    try {
      localStorage.setItem(HELP_LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  const content = HELP_CONTENT[lang];

  return (
    <div
      className="adv-help-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={content.heading}
      onClick={onClose}
    >
      <div className="adv-help-modal" onClick={(e) => e.stopPropagation()}>
        <div className="adv-help-header">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <HelpCircle size={20} color="#c2410c" />
            <h2 className="adv-help-title">{content.heading}</h2>
          </div>
          <button
            type="button"
            className="adv-help-close"
            aria-label={content.closeLabel}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="adv-help-lang-tabs" role="tablist" aria-label="Help Language">
          <button
            type="button"
            role="tab"
            aria-selected={lang === "en"}
            className={`adv-tab${lang === "en" ? " active" : ""}`}
            onClick={() => handleSelectLang("en")}
          >
            English
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={lang === "kn"}
            className={`adv-tab${lang === "kn" ? " active" : ""}`}
            onClick={() => handleSelectLang("kn")}
          >
            ಕನ್ನಡ (Kannada)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={lang === "te"}
            className={`adv-tab${lang === "te" ? " active" : ""}`}
            onClick={() => handleSelectLang("te")}
          >
            తెలుగు (Telugu)
          </button>
        </div>

        <div className="adv-help-body">
          <p className="adv-help-intro">{content.intro}</p>

          <div className="adv-help-sections">
            {content.sections.map((section) => (
              <div key={section.title} className="adv-help-section">
                <h3 className="adv-help-section-title">{section.title}</h3>
                <ul className="adv-help-list">
                  {section.items.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="adv-help-tips">
            <strong>{content.tipTitle}</strong>
            <ul className="adv-help-list" style={{ marginTop: 6 }}>
              {content.tips.map((tip, idx) => (
                <li key={idx}>{tip}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="adv-help-footer">
          <button type="button" className="adv-btn adv-btn-primary" onClick={onClose}>
            {content.closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
