import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { cityByKey, getAllCities } from "../engine/cities";
import MapLocationModal from "./MapLocationModal";
import BirthDetailsModal from "./BirthDetailsModal";
import GotraAutocomplete from "./GotraAutocomplete";
import CategoryManagerModal, { type CategoryManagerItem } from "./CategoryManagerModal";
import { utcOffsetHours } from "../lib/format";
import {
  evaluateGotraPravaraMatch,
  getGotraMap,
  type GotraMatchEvaluation,
} from "../lib/gotra";
import {
  applyFullMatchUrlParams,
  buildAstrologerShareMessage,
  buildFullMatchShareUrl,
  buildMatchingPrintData,
  buildWhatsAppShareUrl,
  computeEntryMatchSummary,
  computePrimaryQuickDetails,
  deleteMatrimonyBook,
  exportMatrimonyBookJson,
  generateMatrimonyId,
  DEFAULT_MATCH_STATUS_LIST,
  getMatchStatusMeta,
  hexToRgbaBg,
  importMatrimonyBookJson,
  MATRIMONY_BOOKS_CHANGE_EVENT,
  readMatchStatuses,
  readMatrimonyBooks,
  saveMatchStatuses,
  upsertMatrimonyBook,
  type MatchStatus,
  type MatchStatusMeta,
  type MatrimonyBook,
  type MatrimonyBookMatchSummary,
  type MatrimonyEntry,
} from "../lib/matrimonyBook";
import {
  calculateAge,
  computeProfileAstroSummary,
  displayBirthDate,
  PROFILES_CHANGE_EVENT,
  readBirthProfiles,
  saveBirthProfile,
  type BirthProfile,
} from "../lib/profiles";
import { readAppSettings } from "../lib/settings";
import type { AppPageId } from "./Sidebar";
import "../styles/matrimonyBook.css";

const MatchingPrintModal = lazy(() => import("./MatchingPrintModal"));

type PrintScope = "all" | MatchStatus | "compare";
type GuideLang = "en" | "te" | "kn";

interface GuideSection {
  title: string;
  steps: string[];
}

const MATRIMONY_GUIDE_CONTENT: Record<
  GuideLang,
  {
    langLabel: string;
    modalTitle: string;
    intro: string;
    sections: GuideSection[];
    footerNote: string;
  }
> = {
  en: {
    langLabel: "English",
    modalTitle: "How to Use Matrimony Book",
    intro:
      "A simple, private notebook to organize astrological compatibility checks for your family. All data stays safely on your own device.",
    sections: [
      {
        title: "1. How to Start (Create a Book)",
        steps: [
          "Click '➕ New Book' in the top bar.",
          "Enter a title (for example, your son's or daughter's name) and select their Primary Profile from saved Profiles (or create one in the Profiles page first).",
          "You can also enter or update the Primary Gotram right below the Primary Profile banner for automatic Gotra & Pravara checks.",
        ],
      },
      {
        title: "2. How to Add & Edit Matches",
        steps: [
          "Click '➕ Add Match' to record a prospective alliance.",
          "Enter the match's Name, Gender, Date of Birth, Time of Birth, and Birth Place (or pick from an existing saved Profile).",
          "Optionally add Gotram, Education/Job, Current Location, and Contact/Source details for your own reference. Click '✏️ Edit' anytime to update.",
        ],
      },
      {
        title: "3. Understanding the Astrology Summary",
        steps: [
          "Ashtakoota score (out of 36), Kuja Dosha, Gotra & Pravara, Paapa Samyam, and Dasha Sandhi are calculated automatically.",
          "Click the small 'i' button next to any term (like Nadi, Paapa Samyam, or Dasha Sandhi) to read a simple, non-alarmist explanation.",
          "Click 'Full Match ↗' to open the complete horoscope comparison with Lagna, Navamsa charts, and Dasha tables.",
        ],
      },
      {
        title: "4. Organizing, Comparing & Taking Notes",
        steps: [
          "Use status tags (New, Shortlisted, Checked, Spoken, Hold, Rejected) and the search/sort bar to keep everything organized.",
          "Tick 'Compare' on 2 or 3 matches and click '⚖️ Compare Side-by-Side' to view them together in one table.",
          "Record 'Parent / Family Notes' and 'Astrologer Remarks' in the Notebook Remarks section—they save automatically.",
        ],
      },
      {
        title: "5. How to Share Safely (🔗 Share)",
        steps: [
          "Click '🔗 Share' on any match to send it to an Astrologer, Match Contact, or Family Member.",
          "Privacy Safe: Only Bride & Groom names and birth details are included in the Share URL. Phone numbers, contact person, center, and your personal notes are excluded.",
          "Type your own custom message (or click '✨ Insert Summary'), then click '💬 Share via WhatsApp' or '📋 Copy URL'. You can also download a '📄 Compatibility PDF'.",
        ],
      },
      {
        title: "6. Printing & Backup (🖨️ Print / 📤 Export)",
        steps: [
          "Click '🖨️ Print', choose a category (All, Shortlisted, Checked, Compared Selection, etc.), and print a clean A4 sheet with an Astrologer Review column.",
          "Since your data is stored locally on this device, use '📤 Export' regularly to save a JSON backup file (and '📥 Import' to restore it on another device).",
        ],
      },
    ],
    footerNote:
      "Note: Numerical scores are only for reference. Always combine thoughtful family discernment with guidance from a trusted family astrologer.",
  },
  te: {
    langLabel: "తెలుగు",
    modalTitle: "Matrimony Book ను ఎలా ఉపయోగించాలి",
    intro:
      "తల్లిదండ్రులు మరియు కుటుంబ సభ్యుల సౌకర్యం కోసం రూపొందించిన సులభమైన, సురక్షితమైన నోట్‌బుక్. మీ వివరాలన్నీ మీ device లోనే భద్రంగా ఉంటాయి.",
    sections: [
      {
        title: "1. ఎలా ప్రారంభించాలి (New Book సృష్టించడం)",
        steps: [
          "పైన ఉన్న '➕ New Book' బటన్ పై క్లిక్ చేయండి.",
          "బుక్‌కు పేరు (ఉదా: మీ అబ్బాయి లేదా అమ్మాయి పేరు) ఇచ్చి, Primary Profile ను ఎంచుకోండి (ముందుగా Profiles పేజీలో వారి జన్మ వివరాలు సేవ్ చేసి ఉండాలి).",
          "Primary Profile బ్యానర్ క్రింద Primary Gotram ను ఎంచుకుంటే Gotra & Pravara చెక్ ఆటోమేటిక్‌గా జరుగుతుంది.",
        ],
      },
      {
        title: "2. Matches ను ఎలా Add & Edit చేయాలి",
        steps: [
          "'➕ Add Match' పై క్లిక్ చేసి కొత్త సంబంధం వివరాలను నమోదు చేయండి.",
          "పేరు, Gender, పుట్టిన తేదీ, సమయం, మరియు పుట్టిన ఊరు నమోదు చేయండి (లేదా ఇప్పటికే సేవ్ చేసిన Profile నుండి ఎంచుకోండి).",
          "మీ రిఫరెన్స్ కోసం Gotram, చదువు/ఉద్యోగం, ఊరు, Contact వివరాలు కూడా జతచేయవచ్చు. మార్పులు చేయాలంటే '✏️ Edit' వాడండి.",
        ],
      },
      {
        title: "3. Astrology Match Summary ను అర్థం చేసుకోవడం",
        steps: [
          "అష్టకూట స్కోర్ (36 కి), కుజ దోషం, గోత్ర-ప్రవర, పాప సామ్యం, దశ సంధి వివరాలు వెంటనే లెక్కించబడతాయి.",
          "ఏదైనా పదాన్ని (ఉదా: Nadi, Paapa Samyam, Dasha Sandhi) సులభంగా అర్థం చేసుకోవడానికి దాని పక్కన ఉన్న చిన్న 'i' బటన్ పై క్లిక్ చేయండి.",
          "పూర్తి లగ్న/నవాంశ చక్రాలను చూడటానికి 'Full Match ↗' బటన్ పై క్లిక్ చేయండి.",
        ],
      },
      {
        title: "4. వడపోత (Filter), Compare & Notes రాయడం",
        steps: [
          "ప్రతి సంబంధానికి New, Shortlisted, Checked, Spoken, Hold, Rejected లాంటి Status ఇవ్వవచ్చు మరియు Search/Sort వాడుకోవచ్చు.",
          "2 లేదా 3 సంబంధాలపై 'Compare' టిక్ చేసి, '⚖️ Compare Side-by-Side' ద్వారా పక్కపక్కనే పోల్చి చూడవచ్చు.",
          "కుటుంబ సభ్యుల అభిప్రాయాలను 'Parent / Family Notes' లోనూ, జ్యోతిష్యుల సూచనలను 'Astrologer Remarks' లోనూ రాసుకోవచ్చు (ఆటోమేటిక్‌గా సేవ్ అవుతాయి).",
        ],
      },
      {
        title: "5. సురక్షితంగా ఎలా Share చేయాలి (🔗 Share)",
        steps: [
          "జ్యోతిష్యుడికి లేదా కుటుంబ సభ్యులకు పంపడానికి '🔗 Share' బటన్ పై క్లిక్ చేయండి.",
          "Privacy Safe: Share URL లో కేవలం వధూవరుల పేర్లు మరియు జన్మ వివరాలు మాత్రమే వెళ్తాయి. ఫోన్ నంబర్లు, Contact Person, Center, మరియు మీ Personal Notes వెళ్ళవు.",
          "మీ స్వంత మెసేజ్ టైప్ చేసి (లేదా '✨ Insert Summary' నొక్కి), '💬 Share via WhatsApp' లేదా '📋 Copy URL' ద్వారా పంపవచ్చు. అవసరమైతే '📄 Compatibility PDF' కూడా డౌన్‌లోడ్ చేసుకోవచ్చు.",
        ],
      },
      {
        title: "6. Print & Backup (🖨️ Print / 📤 Export)",
        steps: [
          "'🖨️ Print' క్లిక్ చేసి మీకు కావలసిన Category (All, Shortlisted, Compared మొదలైనవి) ఎంచుకుని, Astrologer Review కాలమ్‌తో కూడిన A4 షీట్‌ను ప్రింట్ తీసుకోవచ్చు.",
          "డేటా మీ device లోనే ఉంటుంది కాబట్టి, అప్పుడప్పుడు '📤 Export' ద్వారా JSON బ్యాకప్ సేవ్ చేసుకోండి (మరో device లో '📥 Import' ద్వారా తెచ్చుకోవచ్చు).",
        ],
      },
    ],
    footerNote:
      "గమనిక: ఇక్కడ చూపించే అంకెలు కేవలం అవగాహన కోసం మాత్రమే. కుటుంబ పెద్దల ఆలోచన, పరస్పర అంగీకారం, మరియు నమ్మకమైన జ్యోతిష్యుల సలహాతో తుది నిర్ణయం తీసుకోండి.",
  },
  kn: {
    langLabel: "ಕನ್ನಡ",
    modalTitle: "Matrimony Book ಅನ್ನು ಹೇಗೆ ಬಳಸುವುದು",
    intro:
      "ಪೋಷಕರು ಮತ್ತು ಕುಟುಂಬದವರ ಅನುಕೂಲಕ್ಕಾಗಿ ರೂಪಿಸಲಾದ ಸರಳ ಹಾಗೂ ಖಾಸಗಿ ನೋಟ್‌ಬುಕ್. ನಿಮ್ಮ ಎಲ್ಲಾ ಮಾಹಿತಿಯು ನಿಮ್ಮ ಸಾಧನದಲ್ಲೇ (device) ಸುರಕ್ಷಿತವಾಗಿರುತ್ತದೆ.",
    sections: [
      {
        title: "1. ಹೇಗೆ ಪ್ರಾರಂಭಿಸಬೇಕು (New Book ರಚಿಸುವುದು)",
        steps: [
          "ಮೇಲ್ಭಾಗದಲ್ಲಿರುವ '➕ New Book' ಬಟನ್ ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ.",
          "ಪುಸ್ತಕಕ್ಕೆ ಹೆಸರನ್ನು (ಉದಾ: ನಿಮ್ಮ ಮಗ ಅಥವಾ ಮಗಳ ಹೆಸರು) ನೀಡಿ, Primary Profile ಅನ್ನು ಆಯ್ಕೆ ಮಾಡಿ (ಮೊದಲು Profiles ಪುಟದಲ್ಲಿ ಜನ್ಮ ವಿವರಗಳನ್ನು ಸೇವ್ ಮಾಡಿರಬೇಕು).",
          "Primary Profile ಬ್ಯಾನರ್ ಕೆಳಗೆ Primary Gotram ಅನ್ನು ನಮೂದಿಸಿದರೆ ಗೋತ್ರ ಮತ್ತು ಪ್ರವರ ಪರಿಶೀಲನೆ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ನಡೆಯುತ್ತದೆ.",
        ],
      },
      {
        title: "2. Matches ಅನ್ನು ಹೇಗೆ Add ಮತ್ತು Edit ಮಾಡುವುದು",
        steps: [
          "'➕ Add Match' ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ ಹೊಸ ಸಂಬಂಧದ ವಿವರಗಳನ್ನು ಸೇರಿಸಿ.",
          "ಹೆಸರು, Gender, ಹುಟ್ಟಿದ ದಿನಾಂಕ, ಸಮಯ ಮತ್ತು ಹುಟ್ಟಿದ ಸ್ಥಳವನ್ನು ನಮೂದಿಸಿ (ಅಥವಾ ಈಗಾಗಲೇ ಸೇವ್ ಮಾಡಿದ Profile ನಿಂದ ಆಯ್ಕೆ ಮಾಡಿ).",
          "ನಿಮ್ಮ ಮಾಹಿತಿಗಾಗಿ ಗೋತ್ರ, ವಿದ್ಯಾಭ್ಯಾಸ/ಉದ್ಯೋಗ, ಊರು ಮತ್ತು Contact ವಿವರಗಳನ್ನು ಸೇರಿಸಬಹುದು. ಬದಲಾವಣೆಗಾಗಿ '✏️ Edit' ಬಳಸಿ.",
        ],
      },
      {
        title: "3. Astrology Match Summary ಅನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳುವುದು",
        steps: [
          "ಅಷ್ಟಕೂಟ ಅಂಕಗಳು (36 ಕ್ಕೆ), ಕುಜ ದೋಷ, ಗೋತ್ರ-ಪ್ರವರ, ಪಾಪ ಸಾಮ್ಯ ಮತ್ತು ದಶಾ ಸಂಧಿ ವಿವರಗಳು ತಕ್ಷಣವೇ ಲೆಕ್ಕಹಾಕಲ್ಪಡುತ್ತವೆ.",
          "ಯಾವುದೇ ಪದದ (ಉದಾ: Nadi, Paapa Samyam, Dasha Sandhi) ಸರಳ ವಿವರಣೆಗಾಗಿ ಅದರ ಪಕ್ಕದಲ್ಲಿರುವ ಚಿಕ್ಕ 'i' ಬಟನ್ ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ.",
          "ಸಂಪೂರ್ಣ ಲಗ್ನ/ನವಾಂಶ ಕುಂಡಲಿಗಳನ್ನು ನೋಡಲು 'Full Match ↗' ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ.",
        ],
      },
      {
        title: "4. ವಿಂಗಡಣೆ (Filter), Compare ಮತ್ತು Notes ಬರೆಯುವುದು",
        steps: [
          "ಪ್ರತಿ ಸಂಬಂಧಕ್ಕೆ New, Shortlisted, Checked, Spoken, Hold, Rejected ಸ್ಥಿತಿಯನ್ನು ನೀಡಬಹುದು ಹಾಗೂ Search/Sort ಬಳಸಬಹುದು.",
          "2 ಅಥವಾ 3 ಸಂಬಂಧಗಳ ಮೇಲೆ 'Compare' ಟಿಕ್ ಮಾಡಿ, '⚖️ Compare Side-by-Side' ಮೂಲಕ ಒಟ್ಟಿಗೆ ಹೋಲಿಸಿ ನೋಡಬಹುದು.",
          "ಕುಟುಂಬದ ಅಭಿಪ್ರಾಯಗಳನ್ನು 'Parent / Family Notes' ನಲ್ಲಿ ಮತ್ತು ಜ್ಯೋತಿಷಿಗಳ ಸಲಹೆಯನ್ನು 'Astrologer Remarks' ನಲ್ಲಿ ಬರೆದಿಡಬಹುದು (ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಸೇವ್ ಆಗುತ್ತದೆ).",
        ],
      },
      {
        title: "5. ಸುರಕ್ಷಿತವಾಗಿ ಹೇಗೆ Share ಮಾಡುವುದು (🔗 Share)",
        steps: [
          "ಜ್ಯೋತಿಷಿಗಳಿಗೆ ಅಥವಾ ಕುಟುಂಬದವರಿಗೆ ಕಳುಹಿಸಲು '🔗 Share' ಬಟನ್ ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ.",
          "Privacy Safe: Share URL ನಲ್ಲಿ ವಧು-ವರರ ಹೆಸರು ಮತ್ತು ಜನ್ಮ ವಿವರಗಳು ಮಾತ್ರ ಇರುತ್ತವೆ. ಫೋನ್ ಸಂಖ್ಯೆ, Contact Person, Center ಮತ್ತು ನಿಮ್ಮ Personal Notes ಹೋಗುವುದಿಲ್ಲ.",
          "ನಿಮ್ಮದೇ ಸಂದೇಶವನ್ನು ಟೈಪ್ ಮಾಡಿ (ಅಥವಾ '✨ Insert Summary' ಕ್ಲಿಕ್ ಮಾಡಿ), '💬 Share via WhatsApp' ಅಥವಾ '📋 Copy URL' ಮೂಲಕ ಕಳುಹಿಸಿ. '📄 Compatibility PDF' ಕೂಡ ಡೌನ್‌ಲೋಡ್ ಮಾಡಬಹುದು.",
        ],
      },
      {
        title: "6. Print ಮತ್ತು Backup (🖨️ Print / 📤 Export)",
        steps: [
          "'🖨️ Print' ಕ್ಲಿಕ್ ಮಾಡಿ ನಿಮಗೆ ಬೇಕಾದ Category (All, Shortlisted, Compared ಇತ್ಯಾದಿ) ಆಯ್ಕೆ ಮಾಡಿ, Astrologer Review ಕಾಲಮ್ ಇರುವ A4 ಶೀಟ್ ಅನ್ನು ಪ್ರಿಂಟ್ ತೆಗೆದುಕೊಳ್ಳಬಹುದು.",
          "ಡೇಟಾ ನಿಮ್ಮ ಸಾಧನದಲ್ಲೇ ಇರುವುದರಿಂದ, ನಿಯಮಿತವಾಗಿ '📤 Export' ಮೂಲಕ JSON ಬ್ಯಾಕಪ್ ಸೇವ್ ಮಾಡಿಕೊಳ್ಳಿ (ಬೇರೆ ಸಾಧನದಲ್ಲಿ '📥 Import' ಮೂಲಕ ತರಬಹುದು).",
        ],
      },
    ],
    footerNote:
      "ಸೂಚನೆ: ಇಲ್ಲಿರುವ ಅಂಕಗಳು ಕೇವಲ ಮಾರ್ಗದರ್ಶನಕ್ಕಾಗಿ ಮಾತ್ರ. ಕುಟುಂಬದ ವಿವೇಚನೆ, ಪರಸ್ಪರ ಒಪ್ಪಿಗೆ ಮತ್ತು ನಂಬಿಕಸ್ಥ ಜ್ಯೋತಿಷಿಗಳ ಸಲಹೆಯೊಂದಿಗೆ ಅಂತಿಮ ನಿರ್ಧಾರ ಕೈಗೊಳ್ಳಿ.",
  },
};

const ASTRO_INFO_MAP: Record<string, { title: string; text: string }> = {
  kuja: {
    title: "Kuja Dosha (Manglik Check)",
    text: "Compares Mars placement from Lagna and Moon in both charts. Similar Mars strength or classical cancellations often balance it—always confirm exceptions with an astrologer.",
  },
  gotra: {
    title: "Gotra & Pravara",
    text: "Traditional lineage check. Different Gotra and Pravara Rishis are preferred; if Same Pravara or Sagotra appears, consult family elders or a purohit.",
  },
  paapa: {
    title: "Paapa Samyam",
    text: "Compares benefic and malefic planetary weight across both charts so both partners have balanced planetary support.",
  },
  dasha: {
    title: "Dasha Sandhi",
    text: "Checks whether both Mahadashas are ending close together (within 6–12 months). If flagged, an astrologer can review the transition period.",
  },
  Nadi: {
    title: "Nadi (Max 8)",
    text: "Reflects health, vitality, and progeny harmony. Even when 0/8 (same Nadi), astrologers check classical exceptions such as different Rashi or Nakshatra Pada.",
  },
  Rashi: {
    title: "Rashi / Bhakoot (Max 7)",
    text: "Shows emotional, financial, and family wavelength between the two Moon signs.",
  },
  Bhakoot: {
    title: "Bhakoot / Rashi (Max 7)",
    text: "Shows emotional, financial, and family wavelength between the two Moon signs.",
  },
  Gana: {
    title: "Gana (Max 6)",
    text: "Compares temperament and lifestyle nature (Deva, Manushya, Rakshasa) for day-to-day harmony.",
  },
  Maitri: {
    title: "Graha Maitri (Max 5)",
    text: "Checks friendship between the Moon-sign lords—important for mental compatibility and mutual understanding.",
  },
  "Graha Maitri": {
    title: "Graha Maitri (Max 5)",
    text: "Checks friendship between the Moon-sign lords—important for mental compatibility and mutual understanding.",
  },
  Yoni: {
    title: "Yoni (Max 4)",
    text: "Indicates instinctive compatibility, physical harmony, and mutual affection.",
  },
  Tara: {
    title: "Tara (Max 3)",
    text: "Compares birth-star rhythm for shared luck, health, and longevity.",
  },
  Vashya: {
    title: "Vashya (Max 2)",
    text: "Reflects mutual attraction, adaptability, and natural give-and-take.",
  },
  Varna: {
    title: "Varna (Max 1)",
    text: "Indicates ego harmony, spiritual outlook, and shared work ethic.",
  },
};

interface MatrimonyBookPageProps {
  theme: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSidebar: () => void;
  onNavigatePage: (page: AppPageId) => void;
}

interface EntryFormState {
  id?: string;
  profileId?: string;
  name: string;
  date: string;
  time: string;
  cityKey: string;
  manualCoords?: boolean;
  placeName?: string;
  latitude?: number;
  longitude?: number;
  timezoneOffset?: number;
  gotram: string;
  gotraId?: string;
  educationOrJob: string;
  location: string;
  phone: string;
  whatsappSameAsPhone: boolean;
  whatsappNumber: string;
  contactPerson: string;
  sourceCenter: string;
  referenceId: string;
  status: MatchStatus;
  parentNotes: string;
  astrologerRemarks: string;
}

function createEmptyEntryForm(defaultCityKey: string): EntryFormState {
  return {
    name: "",
    date: "1998-01-01",
    time: "10:00",
    cityKey: defaultCityKey,
    gotram: "",
    educationOrJob: "",
    location: "",
    phone: "",
    whatsappSameAsPhone: true,
    whatsappNumber: "",
    contactPerson: "",
    sourceCenter: "",
    referenceId: "",
    status: "new",
    parentNotes: "",
    astrologerRemarks: "",
  };
}

function entryToForm(entry: MatrimonyEntry): EntryFormState {
  return {
    id: entry.id,
    profileId: entry.profileId,
    name: entry.birth.name,
    date: entry.birth.date,
    time: entry.birth.time,
    cityKey: entry.birth.cityKey,
    manualCoords: entry.birth.manualCoords,
    placeName: entry.birth.placeName,
    latitude: entry.birth.latitude,
    longitude: entry.birth.longitude,
    timezoneOffset: entry.birth.timezoneOffset,
    gotram: entry.gotram ?? "",
    gotraId: entry.gotraId,
    educationOrJob: entry.educationOrJob ?? "",
    location: entry.location ?? "",
    phone: entry.contact.phone ?? "",
    whatsappSameAsPhone: entry.contact.whatsappSameAsPhone !== false,
    whatsappNumber: entry.contact.whatsappNumber ?? "",
    contactPerson: entry.contact.contactPerson ?? "",
    sourceCenter: entry.contact.sourceCenter ?? "",
    referenceId: entry.contact.referenceId ?? "",
    status: entry.status,
    parentNotes: entry.parentNotes ?? "",
    astrologerRemarks: entry.astrologerRemarks ?? "",
  };
}

function getScoreBadgeClass(score: number): string {
  if (score >= 24) return "mbook-score-high";
  if (score >= 18) return "mbook-score-mid";
  return "mbook-score-low";
}

export default function MatrimonyBookPage({
  onOpenSidebar: _onOpenSidebar,
  onNavigatePage,
}: MatrimonyBookPageProps) {
  const [cityRefreshTick, setCityRefreshTick] = useState(0);
  const allCities = useMemo(() => {
    void cityRefreshTick;
    return getAllCities();
  }, [cityRefreshTick]);
  const defaultCityKey = allCities[0]?.key ?? "hyderabad";

  const [books, setBooks] = useState<MatrimonyBook[]>(() => readMatrimonyBooks());
  const [matchStatuses, setMatchStatuses] = useState<MatchStatusMeta[]>(() =>
    readMatchStatuses(),
  );
  const [isStatusManagerOpen, setIsStatusManagerOpen] = useState(false);
  const [profiles, setProfiles] = useState<BirthProfile[]>(() => readBirthProfiles());
  const [activeBookId, setActiveBookId] = useState<string>(() => readMatrimonyBooks()[0]?.id ?? "");
  const [selectedEntryId, setSelectedEntryId] = useState<string>("");
  const [mobileExpandedId, setMobileExpandedId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | MatchStatus>("all");
  const [sortBy, setSortBy] = useState<"score" | "recent" | "status">("score");

  // Book modal state
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [newBookTitle, setNewBookTitle] = useState("");
  const [newBookPrimaryId, setNewBookPrimaryId] = useState("");
  const [newBookCountryCode, setNewBookCountryCode] = useState("91");

  // New Primary Profile modal state (from Create New Book -> Add+)
  const [isNewPrimaryModalOpen, setIsNewPrimaryModalOpen] = useState(false);
  const [isNewPrimaryMapOpen, setIsNewPrimaryMapOpen] = useState(false);
  const [newPrimaryName, setNewPrimaryName] = useState("");
  const [newPrimaryGender, setNewPrimaryGender] = useState("Female");
  const [newPrimaryDate, setNewPrimaryDate] = useState("1998-01-01");
  const [newPrimaryTime, setNewPrimaryTime] = useState("12:00");
  const [newPrimaryCategory, setNewPrimaryCategory] = useState("marriage");
  const [newPrimaryCityKey, setNewPrimaryCityKey] = useState(defaultCityKey);
  const [newPrimaryManualCoords, setNewPrimaryManualCoords] = useState(false);
  const [newPrimaryPlaceName, setNewPrimaryPlaceName] = useState(() => cityByKey(defaultCityKey).name);
  const [newPrimaryLat, setNewPrimaryLat] = useState(() => cityByKey(defaultCityKey).latitude);
  const [newPrimaryLon, setNewPrimaryLon] = useState(() => cityByKey(defaultCityKey).longitude);
  const [newPrimaryTzOffset, setNewPrimaryTzOffset] = useState(5.5);
  const [newPrimaryGotram, setNewPrimaryGotram] = useState("");
  const [newPrimaryGotraId, setNewPrimaryGotraId] = useState<string | undefined>(undefined);
  const [newPrimaryNotes, setNewPrimaryNotes] = useState("");
  const [newPrimaryError, setNewPrimaryError] = useState("");

  // Entry modal state
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);
  const [selectedSavedProfileId, setSelectedSavedProfileId] = useState("");
  const [entryForm, setEntryForm] = useState<EntryFormState>(() =>
    createEmptyEntryForm(defaultCityKey),
  );

  // Share, Print & Info state
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [customShareMessage, setCustomShareMessage] = useState("");
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);
  const [copiedShareMsg, setCopiedShareMsg] = useState(false);
  const [activeAstroInfoKey, setActiveAstroInfoKey] = useState<string | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printScope, setPrintScope] = useState<PrintScope>("all");
  const [isGuideModalOpen, setIsGuideModalOpen] = useState(false);
  const [guideLang, setGuideLang] = useState<GuideLang>("en");
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onBooksChange = () => setBooks(readMatrimonyBooks());
    const onProfilesChange = () => setProfiles(readBirthProfiles());
    window.addEventListener(MATRIMONY_BOOKS_CHANGE_EVENT, onBooksChange);
    window.addEventListener(PROFILES_CHANGE_EVENT, onProfilesChange);
    return () => {
      window.removeEventListener(MATRIMONY_BOOKS_CHANGE_EVENT, onBooksChange);
      window.removeEventListener(PROFILES_CHANGE_EVENT, onProfilesChange);
    };
  }, []);

  const activeBook = useMemo(
    () => books.find((b) => b.id === activeBookId) ?? books[0] ?? null,
    [books, activeBookId],
  );

  useEffect(() => {
    if (activeBook && activeBook.id !== activeBookId) {
      setActiveBookId(activeBook.id);
    }
  }, [activeBook, activeBookId]);

  const primaryProfile = useMemo(
    () => profiles.find((p) => p.id === activeBook?.primaryProfileId) ?? null,
    [profiles, activeBook],
  );

  const primaryAstro = useMemo(
    () => (primaryProfile ? computeProfileAstroSummary(primaryProfile) : null),
    [primaryProfile],
  );
  const primaryQuick = useMemo(
    () => computePrimaryQuickDetails(primaryProfile),
    [primaryProfile],
  );

  // Compute match summaries for all entries in the active book (cached by birth details)
  const summaryCacheRef = useRef<Map<string, MatrimonyBookMatchSummary | null>>(new Map());
  const entrySummaries = useMemo(() => {
    const map = new Map<string, MatrimonyBookMatchSummary | null>();
    if (!activeBook) return map;
    const ayanamsha = readAppSettings().ayanamsha;
    const pKey = primaryProfile
      ? `${primaryProfile.id}|${primaryProfile.date}|${primaryProfile.time}|${primaryProfile.cityKey}|${primaryProfile.gender}|${primaryProfile.latitude ?? ""}|${primaryProfile.longitude ?? ""}`
      : "none";

    for (const entry of activeBook.entries) {
      const eKey = `${entry.birth.date}|${entry.birth.time}|${entry.birth.cityKey}|${entry.birth.gender}|${entry.birth.latitude ?? ""}|${entry.birth.longitude ?? ""}|${ayanamsha}`;
      const cacheKey = `${pKey}::${eKey}`;
      if (summaryCacheRef.current.has(cacheKey)) {
        map.set(entry.id, summaryCacheRef.current.get(cacheKey) ?? null);
      } else {
        const computed = computeEntryMatchSummary(primaryProfile, entry.birth);
        summaryCacheRef.current.set(cacheKey, computed);
        map.set(entry.id, computed);
      }
    }
    return map;
  }, [activeBook, primaryProfile]);

  const effectivePrimaryGotram = primaryProfile?.gotram || activeBook?.primaryGotram || "";
  const effectivePrimaryGotraId = primaryProfile?.gotraId || activeBook?.primaryGotraId;

  const entryGotraMatches = useMemo(() => {
    const map = new Map<string, GotraMatchEvaluation | null>();
    if (!activeBook) return map;
    for (const entry of activeBook.entries) {
      map.set(
        entry.id,
        evaluateGotraPravaraMatch(
          effectivePrimaryGotraId,
          effectivePrimaryGotram,
          entry.gotraId,
          entry.gotram,
        ),
      );
    }
    return map;
  }, [activeBook, effectivePrimaryGotraId, effectivePrimaryGotram]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const st of matchStatuses) {
      counts[st.value] = 0;
    }
    if (!activeBook) return counts;
    for (const entry of activeBook.entries) {
      counts[entry.status] = (counts[entry.status] ?? 0) + 1;
    }
    return counts;
  }, [activeBook, matchStatuses]);

  const handleSaveMatchStatuses = (
    nextItems: CategoryManagerItem[],
    deletedValues: string[],
  ) => {
    const existingMap = new Map(matchStatuses.map((s) => [s.value, s]));
    const nextStatuses: MatchStatusMeta[] = nextItems.map((item) => {
      const prev = existingMap.get(item.value);
      return {
        value: item.value,
        label: item.label,
        shortLabel: prev && prev.label === item.label ? prev.shortLabel : item.label,
        color: item.color,
        bgColor: hexToRgbaBg(item.color),
        icon: item.icon,
      };
    });
    saveMatchStatuses(nextStatuses);
    setMatchStatuses(nextStatuses);

    if (deletedValues.length > 0) {
      const deletedSet = new Set(deletedValues);
      if (statusFilter !== "all" && deletedSet.has(statusFilter)) {
        setStatusFilter("all");
      }
      let latestBooks = books;
      for (const book of books) {
        if (book.entries.some((entry) => deletedSet.has(entry.status))) {
          latestBooks = upsertMatrimonyBook({
            ...book,
            entries: book.entries.map((entry) =>
              deletedSet.has(entry.status) ? { ...entry, status: "new" } : entry,
            ),
          });
        }
      }
      setBooks(latestBooks);
    }
  };

  const filteredEntries = useMemo(() => {
    if (!activeBook) return [];
    const q = searchQuery.trim().toLowerCase();
    const list = activeBook.entries.filter((entry) => {
      if (statusFilter !== "all" && entry.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        entry.birth.name,
        entry.gotram,
        entry.location,
        entry.educationOrJob,
        entry.contact.phone,
        entry.contact.sourceCenter,
        entry.contact.contactPerson,
        entry.contact.referenceId,
        entry.parentNotes,
        entry.astrologerRemarks,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === "score") {
        const scoreA = entrySummaries.get(a.id)?.ashtakuta.totalScore ?? -1;
        const scoreB = entrySummaries.get(b.id)?.ashtakuta.totalScore ?? -1;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return b.updatedAt - a.updatedAt;
      }
      if (sortBy === "status") {
        return a.status.localeCompare(b.status) || b.updatedAt - a.updatedAt;
      }
      return b.createdAt - a.createdAt;
    });
    return sorted;
  }, [activeBook, searchQuery, statusFilter, sortBy, entrySummaries]);

  const selectedEntry = useMemo(
    () =>
      filteredEntries.find((e) => e.id === selectedEntryId) ??
      filteredEntries[0] ??
      null,
    [filteredEntries, selectedEntryId],
  );

  const compareEntries = useMemo(() => {
    if (!activeBook) return [];
    return activeBook.entries.filter((e) => compareIds.includes(e.id));
  }, [activeBook, compareIds]);

  const toggleCompareEntry = (entryId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(entryId)) return prev.filter((id) => id !== entryId);
      if (prev.length >= 3) return prev;
      return [...prev, entryId];
    });
  };

  const selectedSummary = selectedEntry
    ? entrySummaries.get(selectedEntry.id) ?? null
    : null;
  const selectedGotraMatch = selectedEntry
    ? entryGotraMatches.get(selectedEntry.id) ?? null
    : null;

  // Handlers
  const handleOpenNewBookModal = () => {
    setNewBookTitle("");
    setNewBookPrimaryId(profiles[0]?.id ?? "");
    setNewBookCountryCode("91");
    setIsBookModalOpen(true);
  };

  const openNewPrimaryProfileModal = () => {
    const city = cityByKey(defaultCityKey);
    setNewPrimaryName("");
    setNewPrimaryGender("Female");
    setNewPrimaryDate("1998-01-01");
    setNewPrimaryTime("12:00");
    setNewPrimaryCategory("marriage");
    setNewPrimaryCityKey(defaultCityKey);
    setNewPrimaryManualCoords(false);
    setNewPrimaryPlaceName(city.name);
    setNewPrimaryLat(city.latitude);
    setNewPrimaryLon(city.longitude);
    setNewPrimaryTzOffset(utcOffsetHours(city.timeZone, new Date()));
    setNewPrimaryGotram("");
    setNewPrimaryGotraId(undefined);
    setNewPrimaryNotes("");
    setNewPrimaryError("");
    setIsNewPrimaryModalOpen(true);
  };

  const handleSaveNewPrimaryProfile = () => {
    const trimmed = newPrimaryName.trim();
    if (!trimmed) {
      setNewPrimaryError("Please enter a name before saving this profile.");
      return;
    }
    if (!newPrimaryDate) {
      setNewPrimaryError("Please enter birth date.");
      return;
    }
    const city = cityByKey(newPrimaryCityKey);
    const id = globalThis.crypto?.randomUUID?.() ?? `profile-${Date.now()}`;
    const created: BirthProfile = {
      id,
      name: trimmed,
      gender: newPrimaryGender === "Female" ? "Female" : "Male",
      category: newPrimaryCategory || "marriage",
      date: newPrimaryDate,
      time: newPrimaryTime.length === 5 ? `${newPrimaryTime}:00` : newPrimaryTime || "12:00:00",
      cityKey: newPrimaryCityKey,
      manualCoords: newPrimaryManualCoords,
      placeName: newPrimaryManualCoords ? newPrimaryPlaceName.trim() : city.name,
      latitude: newPrimaryManualCoords ? newPrimaryLat : city.latitude,
      longitude: newPrimaryManualCoords ? newPrimaryLon : city.longitude,
      timezoneOffset: newPrimaryTzOffset,
      gotram: newPrimaryGotram.trim() || undefined,
      gotraId: newPrimaryGotraId,
      notes: newPrimaryNotes.trim() || undefined,
    };
    saveBirthProfile(created);
    setProfiles(readBirthProfiles());
    setNewBookPrimaryId(id);
    setIsNewPrimaryModalOpen(false);
  };

  const handleCreateBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBookTitle.trim() || !newBookPrimaryId) return;
    const now = Date.now();
    const created: MatrimonyBook = {
      id: generateMatrimonyId("mbook"),
      title: newBookTitle.trim(),
      primaryProfileId: newBookPrimaryId,
      defaultCountryCode: newBookCountryCode.replace(/\D/g, "") || "91",
      entries: [],
      createdAt: now,
      updatedAt: now,
    };
    const next = upsertMatrimonyBook(created);
    setBooks(next);
    setActiveBookId(created.id);
    setSelectedEntryId("");
    setIsBookModalOpen(false);
  };

  const handleDeleteActiveBook = () => {
    if (!activeBook) return;
    if (!window.confirm(`Delete "${activeBook.title}" and all its entries?`)) {
      return;
    }
    const next = deleteMatrimonyBook(activeBook.id);
    setBooks(next);
    setActiveBookId(next[0]?.id ?? "");
    setSelectedEntryId("");
  };

  const handleChangePrimaryProfile = (newProfileId: string) => {
    if (!activeBook) return;
    const next = upsertMatrimonyBook({
      ...activeBook,
      primaryProfileId: newProfileId,
    });
    setBooks(next);
  };

  const defaultMatchGender =
    primaryProfile?.gender.toLowerCase() === "female" ? "Male" : "Female";

  const availableMatchProfiles = useMemo(() => {
    const filtered = profiles.filter((p) => p.id !== primaryProfile?.id);
    return filtered.sort((a, b) => {
      const aOpp = a.gender.toLowerCase() === defaultMatchGender.toLowerCase() ? 0 : 1;
      const bOpp = b.gender.toLowerCase() === defaultMatchGender.toLowerCase() ? 0 : 1;
      if (aOpp !== bOpp) return aOpp - bOpp;
      return a.name.localeCompare(b.name);
    });
  }, [profiles, primaryProfile?.id, defaultMatchGender]);

  const handleOpenAddEntry = () => {
    setSelectedSavedProfileId("");
    setEntryForm(createEmptyEntryForm(defaultCityKey));
    setIsEntryModalOpen(true);
  };

  const handleOpenEditEntry = (entry: MatrimonyEntry) => {
    setSelectedSavedProfileId(entry.profileId ?? "");
    setEntryForm(entryToForm(entry));
    setIsEntryModalOpen(true);
  };

  const handlePickSavedProfile = (profileId: string) => {
    setSelectedSavedProfileId(profileId);
    if (!profileId) return;
    const picked = profiles.find((p) => p.id === profileId);
    if (!picked) return;
    setEntryForm((prev) => ({
      ...prev,
      profileId: picked.id,
      name: picked.name,
      date: picked.date,
      time: picked.time,
      cityKey: picked.cityKey,
      manualCoords: picked.manualCoords,
      placeName: picked.placeName,
      latitude: picked.latitude,
      longitude: picked.longitude,
      timezoneOffset: picked.timezoneOffset,
    }));
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBook || !entryForm.name.trim()) return;
    const now = Date.now();
    const existing = entryForm.id
      ? activeBook.entries.find((item) => item.id === entryForm.id)
      : undefined;

    const entryData: MatrimonyEntry = {
      id: existing?.id ?? generateMatrimonyId("mentry"),
      profileId: entryForm.profileId ?? existing?.profileId,
      birth: {
        name: entryForm.name.trim(),
        gender: defaultMatchGender,
        date: entryForm.date,
        time: entryForm.time,
        cityKey: entryForm.cityKey,
        manualCoords: entryForm.manualCoords,
        placeName: entryForm.placeName,
        latitude: entryForm.latitude,
        longitude: entryForm.longitude,
        timezoneOffset: entryForm.timezoneOffset,
        category: "marriage",
      },
      gotram: entryForm.gotram.trim() || undefined,
      gotraId: entryForm.gotraId,
      educationOrJob: entryForm.educationOrJob.trim() || undefined,
      location: entryForm.location.trim() || undefined,
      contact: {
        phone: entryForm.phone.trim(),
        whatsappSameAsPhone: entryForm.whatsappSameAsPhone,
        whatsappNumber: entryForm.whatsappSameAsPhone
          ? undefined
          : entryForm.whatsappNumber.trim() || undefined,
        contactPerson: entryForm.contactPerson.trim() || undefined,
        sourceCenter: entryForm.sourceCenter.trim() || undefined,
        referenceId: entryForm.referenceId.trim() || undefined,
      },
      status: entryForm.status,
      parentNotes: entryForm.parentNotes.trim() || undefined,
      astrologerRemarks: entryForm.astrologerRemarks.trim() || undefined,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    const nextEntries = existing
      ? activeBook.entries.map((item) =>
        item.id === entryData.id ? entryData : item,
      )
      : [entryData, ...activeBook.entries];

    const next = upsertMatrimonyBook({
      ...activeBook,
      entries: nextEntries,
    });
    setBooks(next);
    setSelectedEntryId(entryData.id);
    setIsEntryModalOpen(false);
  };

  const handlePatchEntry = (
    entryId: string,
    patch: Partial<Pick<MatrimonyEntry, "status" | "parentNotes" | "astrologerRemarks" | "profileId">>,
  ) => {
    if (!activeBook) return;
    const nextEntries = activeBook.entries.map((item) =>
      item.id === entryId ? { ...item, ...patch, updatedAt: Date.now() } : item,
    );
    const next = upsertMatrimonyBook({
      ...activeBook,
      entries: nextEntries,
    });
    setBooks(next);
  };

  const handleDeleteEntry = (entry: MatrimonyEntry) => {
    if (!activeBook) return;
    if (!window.confirm(`Remove "${entry.birth.name}" from this Matrimony Book?`)) {
      return;
    }
    const nextEntries = activeBook.entries.filter((item) => item.id !== entry.id);
    const next = upsertMatrimonyBook({
      ...activeBook,
      entries: nextEntries,
    });
    setBooks(next);
    if (selectedEntryId === entry.id) {
      setSelectedEntryId("");
    }
  };

  const handleSaveEntryToMainProfiles = (entry: MatrimonyEntry) => {
    const profileId = entry.profileId || generateMatrimonyId("prof");
    saveBirthProfile({
      id: profileId,
      ...entry.birth,
      category: "marriage",
      notes: [
        entry.gotram ? `Gotram: ${entry.gotram}` : "",
        entry.contact.phone ? `Phone: ${entry.contact.phone}` : "",
        entry.contact.sourceCenter ? `Source: ${entry.contact.sourceCenter}` : "",
      ]
        .filter(Boolean)
        .join(" | "),
    });
    handlePatchEntry(entry.id, { profileId });
    setProfiles(readBirthProfiles());
  };

  const handleExportBook = () => {
    if (!activeBook) return;
    const json = exportMatrimonyBookJson(activeBook);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeBook.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "matrimony-book"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBookFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const { book, error } = importMatrimonyBookJson(text);
      if (!book) {
        setImportFeedback(error || "Import failed.");
        return;
      }
      const next = upsertMatrimonyBook(book);
      setBooks(next);
      setActiveBookId(book.id);
      setImportFeedback(`Imported "${book.title}" with ${book.entries.length} entries.`);
      setTimeout(() => setImportFeedback(null), 3500);
    } catch {
      setImportFeedback("Could not read file.");
    }
  };

  const handleOpenFullMatch = (entry: MatrimonyEntry) => {
    if (!primaryProfile) return;
    applyFullMatchUrlParams(primaryProfile, entry.birth);
    onNavigatePage("matching");
  };

  const shareMatchUrl =
    primaryProfile && selectedEntry
      ? buildFullMatchShareUrl(primaryProfile, selectedEntry.birth)
      : "";

  const astrologerShareMessage =
    primaryProfile && selectedEntry
      ? buildAstrologerShareMessage(
        primaryProfile,
        selectedEntry,
        selectedSummary,
        effectivePrimaryGotram || undefined,
      )
      : "";

  const handleCopyShareValue = (value: string, kind: "url" | "msg") => {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => { });
    if (kind === "url") {
      setCopiedShareUrl(true);
      setTimeout(() => setCopiedShareUrl(false), 1800);
    } else {
      setCopiedShareMsg(true);
      setTimeout(() => setCopiedShareMsg(false), 1800);
    }
  };

  const finalShareMessage = useMemo(() => {
    const trimmed = customShareMessage.trim();
    if (!trimmed) {
      return shareMatchUrl;
    }
    if (shareMatchUrl && !trimmed.includes(shareMatchUrl)) {
      return `${trimmed}\n\n${shareMatchUrl}`;
    }
    return trimmed;
  }, [customShareMessage, shareMatchUrl]);

  const reportPrintData = useMemo(() => {
    if (!isReportModalOpen || !primaryProfile || !selectedEntry) return null;
    return buildMatchingPrintData(primaryProfile, selectedEntry.birth);
  }, [isReportModalOpen, primaryProfile, selectedEntry]);

  const printEntries = useMemo(() => {
    if (!activeBook) return [];
    if (printScope === "all") {
      return activeBook.entries;
    }
    if (printScope === "compare") {
      return compareEntries;
    }
    return activeBook.entries.filter((e) => e.status === printScope);
  }, [activeBook, printScope, compareEntries]);

  const triggerPrintWithScope = (scope: PrintScope) => {
    setPrintScope(scope);
    setIsPrintModalOpen(false);
    window.setTimeout(() => window.print(), 60);
  };

  const toggleAstroInfo = (key: string) => {
    setActiveAstroInfoKey((prev) => (prev === key ? null : key));
  };

  const selectedCityObj = useMemo(
    () => cityByKey(entryForm.cityKey),
    [entryForm.cityKey, cityRefreshTick],
  );

  const selectedDetailPanel =
    selectedEntry && activeBook ? (
      <section className="mbook-detail-panel" aria-label="Selected match details">
        <div className="mbook-detail-header">
          <div>
            <h2 style={{ margin: 0, fontSize: "1.2rem" }}>
              {selectedEntry.birth.name}
              {calculateAge(selectedEntry.birth.date) !== null
                ? `, ${calculateAge(selectedEntry.birth.date)} yrs`
                : ""}
            </h2>
            <div className="mbook-entry-sub">
              {selectedEntry.birth.gender} • DOB: {displayBirthDate(selectedEntry.birth.date)} •
              Time: {selectedEntry.birth.time} • {cityByKey(selectedEntry.birth.cityKey).name}
            </div>
          </div>

          <div className="mbook-detail-actions">
            <select
              className="mbook-select"
              aria-label="Match status"
              value={selectedEntry.status}
              onChange={(e) => {
                if (e.target.value === "__manage__") {
                  setIsStatusManagerOpen(true);
                  return;
                }
                handlePatchEntry(selectedEntry.id, {
                  status: e.target.value as MatchStatus,
                });
              }}
            >
              {matchStatuses.map((st) => (
                <option key={st.value} value={st.value}>
                  {st.icon} {st.label}
                </option>
              ))}
              <option value="__manage__">➕ Add / Manage Categories...</option>
            </select>
            {primaryProfile && (
              <>
                <button
                  type="button"
                  className="mbook-btn mbook-btn-primary mbook-no-print"
                  onClick={() => handleOpenFullMatch(selectedEntry)}
                  title="Open full Ashtakoota & Chart comparison"
                >
                  Full Match ↗
                </button>
                <button
                  type="button"
                  className="mbook-btn mbook-no-print"
                  onClick={() => {
                    setCustomShareMessage("");
                    setCopiedShareUrl(false);
                    setCopiedShareMsg(false);
                    setIsShareModalOpen(true);
                  }}
                  title="Share Match URL & Summary with Astrologer or Friends (Privacy Safe)"
                >
                  <span aria-hidden="true">🔗</span>
                  <span className="mbook-btn-label">Share</span>
                </button>
              </>
            )}
            <button
              type="button"
              className="mbook-btn mbook-no-print"
              onClick={() => handleOpenEditEntry(selectedEntry)}
              title="Edit match"
            >
              <span aria-hidden="true">✏️</span>
              <span className="mbook-btn-label">Edit</span>
            </button>
            <button
              type="button"
              className="mbook-btn mbook-btn-danger mbook-no-print"
              onClick={() => handleDeleteEntry(selectedEntry)}
              title="Delete match"
            >
              🗑️
            </button>
          </div>
        </div>

        {/* Contact & Call/WhatsApp Card */}
        <div className="mbook-detail-section">
          <h3 className="mbook-section-title">📞 Contact &amp; Biodata</h3>
          <div className="mbook-info-grid">
            <div className="mbook-info-item">
              <span>Phone Number</span>
              <strong>{selectedEntry.contact.phone || "Not added"}</strong>
            </div>
            <div className="mbook-info-item">
              <span>Contact Person</span>
              <strong>{selectedEntry.contact.contactPerson || "—"}</strong>
            </div>
            <div className="mbook-info-item">
              <span>Matrimony Center / Source</span>
              <strong>
                {selectedEntry.contact.sourceCenter || "—"}
                {selectedEntry.contact.referenceId
                  ? ` (ID: ${selectedEntry.contact.referenceId})`
                  : ""}
              </strong>
            </div>
            <div className="mbook-info-item">
              <span>Gotram &amp; Pravara</span>
              <strong>{selectedEntry.gotram || "—"}</strong>
              {selectedEntry.gotraId && getGotraMap()[selectedEntry.gotraId]?.rishis.length ? (
                <div style={{ fontSize: "0.75rem", color: "var(--jk-text-muted)" }}>
                  {getGotraMap()[selectedEntry.gotraId].rishis.join(" • ")}
                </div>
              ) : null}
            </div>
            <div className="mbook-info-item">
              <span>Education / Job</span>
              <strong>{selectedEntry.educationOrJob || "—"}</strong>
            </div>
            <div className="mbook-info-item">
              <span>Current Location</span>
              <strong>{selectedEntry.location || "—"}</strong>
            </div>
          </div>
        </div>

        {/* Astrology Quick Summary */}
        {selectedSummary && (
          <div className="mbook-detail-section">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "0.5rem",
              }}
            >
              <h3 className="mbook-section-title">🔮 Astrology Match Summary</h3>
              <span
                className={`mbook-score-badge ${getScoreBadgeClass(
                  selectedSummary.ashtakuta.totalScore,
                )}`}
              >
                Ashtakoota: {selectedSummary.ashtakuta.totalScore} /{" "}
                {selectedSummary.ashtakuta.maxScore}
              </span>
            </div>

            <div className="mbook-info-grid">
              <div className="mbook-info-item">
                <span>Nakshatra &amp; Rashi</span>
                <strong>
                  {selectedSummary.entryNakshatra} (Pada {selectedSummary.entryPada}) •{" "}
                  {selectedSummary.entryRashi}
                </strong>
              </div>
              <div className="mbook-info-item">
                <span>Lagna &amp; Current Dasha</span>
                <strong>
                  {selectedSummary.entryLagna} • {selectedSummary.entryCurrentDasha}
                </strong>
              </div>
              <div className="mbook-info-item">
                <span>
                  Kuja Dosha Check
                  <button
                    type="button"
                    className={`mbook-info-btn mbook-no-print ${activeAstroInfoKey === "kuja" ? "active" : ""}`}
                    onClick={() => toggleAstroInfo("kuja")}
                    aria-label="What is Kuja Dosha Check?"
                    title="Click for plain-language explanation"
                  >
                    i
                  </button>
                </span>
                <strong>
                  {selectedSummary.kujaCompatible ? "✅ Compatible" : "⚠️ Check Needed"} (
                  {selectedSummary.kujaEntry.label})
                </strong>
              </div>
              {selectedGotraMatch && (
                <div className="mbook-info-item">
                  <span>
                    Gotra &amp; Pravara Check
                    <button
                      type="button"
                      className={`mbook-info-btn mbook-no-print ${activeAstroInfoKey === "gotra" ? "active" : ""}`}
                      onClick={() => toggleAstroInfo("gotra")}
                      aria-label="What is Gotra & Pravara Check?"
                      title="Click for plain-language explanation"
                    >
                      i
                    </button>
                  </span>
                  <strong>
                    {selectedGotraMatch.status === "different"
                      ? "✅ "
                      : selectedGotraMatch.status === "same_pravara"
                        ? "⚠️ "
                        : "❌ "}
                    {selectedGotraMatch.detail}
                  </strong>
                </div>
              )}
              <div className="mbook-info-item">
                <span>
                  Paapa Samyam
                  <button
                    type="button"
                    className={`mbook-info-btn mbook-no-print ${activeAstroInfoKey === "paapa" ? "active" : ""}`}
                    onClick={() => toggleAstroInfo("paapa")}
                    aria-label="What is Paapa Samyam?"
                    title="Click for plain-language explanation"
                  >
                    i
                  </button>
                </span>
                <strong>
                  {selectedSummary.paapaSamyam.compatible ? "✅ " : "⚠️ "}
                  {selectedSummary.paapaSamyam.summary}
                </strong>
              </div>
              <div className="mbook-info-item">
                <span>
                  Dasha Sandhi
                  <button
                    type="button"
                    className={`mbook-info-btn mbook-no-print ${activeAstroInfoKey === "dasha" ? "active" : ""}`}
                    onClick={() => toggleAstroInfo("dasha")}
                    aria-label="What is Dasha Sandhi?"
                    title="Click for plain-language explanation"
                  >
                    i
                  </button>
                </span>
                <strong>
                  {selectedSummary.dashaSandhi.hasSandhi ? "⚠️ " : "✅ "}
                  {selectedSummary.dashaSandhi.hasSandhi
                    ? selectedSummary.dashaSandhi.detail
                    : selectedSummary.dashaSandhi.label}
                </strong>
              </div>
            </div>

            <div className="mbook-kuta-grid">
              {selectedSummary.ashtakuta.kutas.map((kuta) => {
                const hasInfo = Boolean(ASTRO_INFO_MAP[kuta.name]);
                const isActive = activeAstroInfoKey === kuta.name;
                return (
                  <div
                    key={kuta.name}
                    className={`mbook-kuta-cell ${isActive ? "active" : ""}`}
                  >
                    <span>
                      {kuta.name}
                      {hasInfo && (
                        <button
                          type="button"
                          className={`mbook-info-btn mbook-no-print ${isActive ? "active" : ""}`}
                          onClick={() => toggleAstroInfo(kuta.name)}
                          aria-label={`Explain ${kuta.name}`}
                          title={`Click to learn about ${kuta.name}`}
                        >
                          i
                        </button>
                      )}
                    </span>
                    <strong>
                      {kuta.score}/{kuta.max}
                    </strong>
                  </div>
                );
              })}
            </div>

            {activeAstroInfoKey && ASTRO_INFO_MAP[activeAstroInfoKey] && (
              <div className="mbook-astro-explain mbook-no-print" role="note">
                <div>
                  <strong>{ASTRO_INFO_MAP[activeAstroInfoKey].title}:</strong>{" "}
                  {ASTRO_INFO_MAP[activeAstroInfoKey].text}
                </div>
                <button
                  type="button"
                  className="mbook-modal-close"
                  onClick={() => setActiveAstroInfoKey(null)}
                  aria-label="Close explanation"
                  style={{ width: "24px", height: "24px", fontSize: "0.75rem", flexShrink: 0 }}
                >
                  ✕
                </button>
              </div>
            )}
          </div>
        )}

        {/* Notebook Notes */}
        <div className="mbook-detail-section">
          <h3 className="mbook-section-title">📝 Notebook Remarks</h3>
          <div className="mbook-field">
            <label htmlFor="mbook-parent-notes">Parent / Family Notes</label>
            <textarea
              id="mbook-parent-notes"
              className="mbook-textarea"
              placeholder="e.g., Father spoke on Sunday, planning to meet next week..."
              value={selectedEntry.parentNotes ?? ""}
              onChange={(e) =>
                handlePatchEntry(selectedEntry.id, {
                  parentNotes: e.target.value,
                })
              }
            />
          </div>
          <div className="mbook-field">
            <label htmlFor="mbook-astro-remarks">Astrologer Remarks</label>
            <textarea
              id="mbook-astro-remarks"
              className="mbook-textarea"
              placeholder="e.g., Guruji checked Dasha sandhi & Nadi exception..."
              value={selectedEntry.astrologerRemarks ?? ""}
              onChange={(e) =>
                handlePatchEntry(selectedEntry.id, {
                  astrologerRemarks: e.target.value,
                })
              }
            />
          </div>

          <div className="mbook-no-print" style={{ display: "flex", gap: "0.5rem" }}>
            <button
              type="button"
              className="mbook-btn"
              onClick={() => handleSaveEntryToMainProfiles(selectedEntry)}
            >
              {selectedEntry.profileId ? "✅ Synced to Profiles" : "👥 Save to Main Profiles"}
            </button>
          </div>
        </div>
      </section>
    ) : null;

  return (
    <div className="mbook-page">
      {/* Header */}
      <header className="mbook-header mbook-screen-only">
        <div className="mbook-header-left">
          <div className="mbook-title-wrap">
            <span aria-hidden="true">📖</span>
            <h1 className="mbook-title">Matrimony Book</h1>
          </div>
          {books.length > 0 && (
            <select
              className="mbook-select mbook-book-select"
              aria-label="Select Matrimony Book"
              value={activeBook?.id ?? ""}
              onChange={(e) => {
                setActiveBookId(e.target.value);
                setSelectedEntryId("");
                setMobileExpandedId(null);
                setCompareIds([]);
              }}
            >
              {books.map((book) => (
                <option key={book.id} value={book.id}>
                  {book.title} ({book.entries.length})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="mbook-header-actions">
          <button
            type="button"
            className="mbook-btn"
            onClick={() => setIsGuideModalOpen(true)}
            title="How to use Matrimony Book (English / తెలుగు / ಕನ್ನಡ)"
          >
            <span aria-hidden="true">❓</span>
            <span className="mbook-btn-label">Guide</span>
          </button>
          <button
            type="button"
            className="mbook-btn mbook-btn-primary"
            onClick={handleOpenNewBookModal}
          >
            <span>➕</span>
            <span>New Book</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: "none" }}
            onChange={handleImportBookFile}
          />
          <button
            type="button"
            className="mbook-btn"
            onClick={() => fileInputRef.current?.click()}
            title="Import a shared Matrimony Book JSON"
          >
            <span aria-hidden="true">📥</span>
            <span className="mbook-btn-label">Import</span>
          </button>
          {activeBook && (
            <>
              <button
                type="button"
                className="mbook-btn"
                onClick={handleExportBook}
                title="Export this Book as JSON for backup or sharing with Astrologer"
              >
                <span aria-hidden="true">📤</span>
                <span className="mbook-btn-label">Export</span>
              </button>
              <button
                type="button"
                className="mbook-btn"
                onClick={() => {
                  setPrintScope(statusFilter === "all" ? "all" : statusFilter);
                  setIsPrintModalOpen(true);
                }}
                title="Choose category & print Matrimony Book"
              >
                <span aria-hidden="true">🖨️</span>
                <span className="mbook-btn-label">Print</span>
              </button>
              <button
                type="button"
                className="mbook-btn mbook-btn-danger"
                onClick={handleDeleteActiveBook}
                title="Delete current Matrimony Book"
              >
                <span aria-hidden="true">🗑️</span>
              </button>
            </>
          )}
        </div>
      </header>

      <main className="mbook-main mbook-screen-only">
        {importFeedback && (
          <div className="mbook-stat-chip" role="status">
            <span>ℹ️ {importFeedback}</span>
          </div>
        )}

        {/* Empty State: No Books Yet */}
        {!activeBook ? (
          <div className="mbook-empty-card">
            <div style={{ fontSize: "2.4rem" }} aria-hidden="true">
              📖💍
            </div>
            <h2 style={{ margin: 0 }}>Create Your First Matrimony Book</h2>
            <p style={{ margin: 0, maxWidth: 520, color: "var(--jk-text-secondary)" }}>
              Keep all bride/groom profiles from matrimony centers in one organized digital
              notebook—with automatic Ashtakoota &amp; Kuja Dosha scores, parent notes,
              astrologer remarks, and 1-tap Call &amp; WhatsApp links.
            </p>
            {profiles.length === 0 ? (
              <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="mbook-btn mbook-btn-primary"
                  onClick={() => onNavigatePage("profiles")}
                >
                  👥 Add Primary Profile in Profiles First
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="mbook-btn mbook-btn-primary"
                onClick={handleOpenNewBookModal}
              >
                ➕ Create Matrimony Book
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Primary Profile Banner */}
            <section className="mbook-primary-banner" aria-label="Primary profile summary">
              <div className="mbook-primary-info">
                {primaryProfile ? (
                  <>
                    <h2>
                      {primaryProfile.gender === "Female" ? "👰" : "🤵"} Primary:{" "}
                      {primaryProfile.name}
                    </h2>
                    <div className="mbook-primary-meta">
                      {displayBirthDate(primaryProfile.date)} •{" "}
                      {primaryQuick
                        ? `${primaryQuick.nakshatra} (Pada ${primaryQuick.pada}) • ${primaryQuick.rashi} • ${primaryQuick.kujaLabel} • Dasha: ${primaryQuick.currentDasha}`
                        : primaryAstro
                          ? `${primaryAstro.nakshatraName} (Pada ${primaryAstro.pada}) • ${primaryAstro.rashiName}`
                          : "Chart ready"}
                      {effectivePrimaryGotram ? ` • Gotram: ${effectivePrimaryGotram}` : ""}
                    </div>
                  </>
                ) : (
                  <div>
                    <strong>Primary Profile Missing</strong>
                    <div className="mbook-primary-meta">
                      Select a saved profile below to compute match scores:
                      <select
                        className="mbook-select"
                        style={{ marginLeft: "0.5rem" }}
                        value=""
                        onChange={(e) => handleChangePrimaryProfile(e.target.value)}
                      >
                        <option value="" disabled>
                          Choose primary profile...
                        </option>
                        {profiles.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.gender})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <div className="mbook-stats-row">
                <span className="mbook-stat-chip">
                  Total: <strong>{activeBook.entries.length}</strong>
                </span>
                <span className="mbook-stat-chip">
                  ⭐ Shortlisted: <strong>{statusCounts.shortlisted}</strong>
                </span>
                <span className="mbook-stat-chip">
                  🔮 Checked: <strong>{statusCounts.astrologer_checked}</strong>
                </span>
                <span className="mbook-stat-chip">
                  📞 Spoken: <strong>{statusCounts.family_spoken}</strong>
                </span>
              </div>
            </section>

            {/* Search, Filter & Add Toolbar */}
            <section className="mbook-toolbar" aria-label="Search and filters">
              <div className="mbook-toolbar-top">
                <input
                  type="text"
                  className="mbook-search-input"
                  placeholder="Search by name, gotram, phone, center, location, notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <div className="mbook-toolbar-controls">
                  <select
                    className="mbook-select"
                    aria-label="Sort matches"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as "score" | "recent" | "status")}
                  >
                    <option value="score">Sort: Guna Score (High → Low)</option>
                    <option value="recent">Sort: Recently Added</option>
                    <option value="status">Sort: Status</option>
                  </select>
                  <button
                    type="button"
                    className="mbook-btn mbook-btn-primary"
                    onClick={handleOpenAddEntry}
                  >
                    ➕ Add Match
                  </button>
                </div>
              </div>

              <div className="mbook-filter-pills">
                <button
                  type="button"
                  className={`mbook-pill ${statusFilter === "all" ? "active" : ""}`}
                  onClick={() => setStatusFilter("all")}
                >
                  All ({activeBook.entries.length})
                </button>
                {matchStatuses.map((st) => (
                  <button
                    key={st.value}
                    type="button"
                    className={`mbook-pill ${statusFilter === st.value ? "active" : ""}`}
                    onClick={() => setStatusFilter(st.value)}
                  >
                    {st.icon} {st.shortLabel} ({statusCounts[st.value] ?? 0})
                  </button>
                ))}
              </div>
            </section>

            {/* Side-by-Side Compare Bar */}
            {compareEntries.length > 0 && (
              <div className="mbook-compare-bar mbook-no-print">
                <div>
                  <strong>Compare ({compareEntries.length}/3):</strong>{" "}
                  {compareEntries.map((e) => e.birth.name).join(" vs ")}
                </div>
                <div style={{ display: "flex", gap: "0.45rem" }}>
                  <button
                    type="button"
                    className="mbook-btn mbook-btn-primary"
                    disabled={compareEntries.length < 2}
                    onClick={() => setIsCompareModalOpen(true)}
                  >
                    ⚖️ Compare Side-by-Side
                  </button>
                  <button
                    type="button"
                    className="mbook-btn"
                    onClick={() => setCompareIds([])}
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            {/* Master-Detail Notebook */}
            {filteredEntries.length === 0 ? (
              <div className="mbook-empty-card">
                <p style={{ margin: 0, color: "var(--jk-text-secondary)" }}>
                  {activeBook.entries.length === 0
                    ? "No matches added to this book yet. Click '+ Add Match' to record your first profile."
                    : "No matches match your current search or filter."}
                </p>
                {activeBook.entries.length === 0 && (
                  <button
                    type="button"
                    className="mbook-btn mbook-btn-primary"
                    onClick={handleOpenAddEntry}
                  >
                    ➕ Add First Match
                  </button>
                )}
              </div>
            ) : (
              <div className="mbook-workspace">
                {/* Left: Entries Index */}
                <div className="mbook-list-panel">
                  {filteredEntries.map((entry) => {
                    const summary = entrySummaries.get(entry.id) ?? null;
                    const age = calculateAge(entry.birth.date);
                    const statusMeta = getMatchStatusMeta(entry.status, matchStatuses);
                    const isSelected = selectedEntry?.id === entry.id;

                    return (
                      <div key={entry.id}>
                        <article
                          className={`mbook-entry-card ${isSelected ? "selected" : ""}`}
                          onClick={() => {
                            setSelectedEntryId(entry.id);
                            setMobileExpandedId((prev) =>
                              prev === entry.id ? null : entry.id,
                            );
                          }}
                        >
                          <div className="mbook-entry-top">
                            <div>
                              <h3 className="mbook-entry-name">
                                {entry.birth.name}
                                {age !== null ? ` (${age}y)` : ""}
                              </h3>
                              <div className="mbook-entry-sub">
                                {summary
                                  ? `${summary.entryNakshatra} (${summary.entryPada}) • ${summary.entryRashi}`
                                  : displayBirthDate(entry.birth.date)}
                              </div>
                            </div>
                            {summary && (
                              <span
                                className={`mbook-score-badge ${getScoreBadgeClass(
                                  summary.ashtakuta.totalScore,
                                )}`}
                              >
                                {summary.ashtakuta.totalScore}/36
                              </span>
                            )}
                          </div>

                          <div className="mbook-entry-meta">
                            {entry.location && <span>📍 {entry.location}</span>}
                            {entry.contact.sourceCenter && (
                              <span>🏢 {entry.contact.sourceCenter}</span>
                            )}
                            {summary && (
                              <span>
                                {summary.kujaCompatible ? "✅ Kuja OK" : "⚠️ Check Kuja"}
                              </span>
                            )}
                            {summary?.dashaSandhi.hasSandhi && <span>⚠️ Dasha Sandhi</span>}
                            {(() => {
                              const gm = entryGotraMatches.get(entry.id);
                              if (!gm) return null;
                              const icon =
                                gm.status === "different"
                                  ? "✅"
                                  : gm.status === "same_pravara"
                                    ? "⚠️"
                                    : "❌";
                              return (
                                <span>
                                  {icon} {gm.label}
                                </span>
                              );
                            })()}
                          </div>

                          <div className="mbook-entry-footer">
                            <span
                              className="mbook-status-badge"
                              style={{
                                color: statusMeta.color,
                                backgroundColor: statusMeta.bgColor,
                              }}
                            >
                              {statusMeta.icon} {statusMeta.shortLabel}
                            </span>

                            <div
                              className="mbook-quick-contact"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <label
                                className="mbook-compare-check"
                                title={
                                  !compareIds.includes(entry.id) && compareIds.length >= 3
                                    ? "Max 3 matches can be compared"
                                    : "Select to compare side-by-side"
                                }
                              >
                                <input
                                  type="checkbox"
                                  checked={compareIds.includes(entry.id)}
                                  disabled={!compareIds.includes(entry.id) && compareIds.length >= 3}
                                  onChange={() => toggleCompareEntry(entry.id)}
                                />
                                <span>Compare</span>
                              </label>
                            </div>
                          </div>
                        </article>
                        {isSelected && mobileExpandedId === entry.id && selectedDetailPanel && (
                          <div className="mbook-mobile-inline-detail">{selectedDetailPanel}</div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Right: Selected Notebook Page (Desktop) */}
                <div className="mbook-desktop-detail">{selectedDetailPanel}</div>
              </div>
            )}
          </>
        )}

        <footer
          style={{
            marginTop: "1rem",
            padding: "0.85rem 1rem",
            borderRadius: "10px",
            border: "1px solid var(--jk-border-light, #e2e8f0)",
            background: "var(--jk-bg-card, #ffffff)",
            fontSize: "0.8rem",
            lineHeight: 1.55,
            color: "var(--jk-text-muted, #64748b)",
          }}
        >
          <p style={{ margin: "0 0 0.45rem" }}>
            <strong>🙏 Gentle Note:</strong> The e-Jataka Matrimony Book is humbly offered as a
            free, personal note-keeping and astrological calculation aid for parents and families.
            It does not provide or promote any matchmaking, matrimonial, or paid consultation
            services.
          </p>
          <p style={{ margin: 0 }}>
            The numerical scores and astrological calculations presented here are intended for
            reference only and should not be the sole basis for marriage decisions. Families are
            respectfully encouraged to exercise thoughtful discernment, consider mutual
            understanding, personal values, practical circumstances, and the willing consent of both
            individuals, and seek guidance from a trusted family astrologer if desired before making
            any final decisions.
          </p>
        </footer>
      </main>

      {/* New Book Modal */}
      {isBookModalOpen && (
        <div
          className="mbook-modal-backdrop mbook-screen-only"
          role="dialog"
          aria-modal="true"
          aria-label="Create Matrimony Book"
        >
          <form className="mbook-modal" onSubmit={handleCreateBook}>
            <div className="mbook-modal-header">
              <h2 style={{ margin: 0 }}>📖 Create New Matrimony Book</h2>
              <button
                type="button"
                className="mbook-modal-close"
                aria-label="Close modal"
                onClick={() => setIsBookModalOpen(false)}
              >
                ✕
              </button>
            </div>
            <div className="mbook-modal-body">
              <div className="mbook-field">
                <label htmlFor="book-title-input">Book Title</label>
                <input
                  id="book-title-input"
                  type="text"
                  required
                  placeholder="e.g., Sravani Alliances 2026"
                  value={newBookTitle}
                  onChange={(e) => setNewBookTitle(e.target.value)}
                />
              </div>

              <div className="mbook-field">
                <label htmlFor="book-primary-select">Primary Bride / Groom Profile</label>
                <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                  <select
                    id="book-primary-select"
                    required
                    style={{ flex: 1, minWidth: 0 }}
                    value={newBookPrimaryId}
                    onChange={(e) => {
                      if (e.target.value === "__add_new__") {
                        openNewPrimaryProfileModal();
                        return;
                      }
                      setNewBookPrimaryId(e.target.value);
                    }}
                  >
                    <option value="" disabled>
                      Select primary profile...
                    </option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.gender} • {displayBirthDate(p.date)})
                      </option>
                    ))}
                    <option value="__add_new__">➕ Add+ (New Profile)</option>
                  </select>
                  <button
                    type="button"
                    className="mbook-btn mbook-btn-primary"
                    onClick={openNewPrimaryProfileModal}
                    title="Add a new primary birth profile"
                    style={{ whiteSpace: "nowrap" }}
                  >
                    Add+
                  </button>
                </div>
              </div>

              <div className="mbook-field">
                <label htmlFor="book-cc-input">Default Country Code (for Call/WhatsApp)</label>
                <input
                  id="book-cc-input"
                  type="text"
                  placeholder="91"
                  value={newBookCountryCode}
                  onChange={(e) => setNewBookCountryCode(e.target.value)}
                />
              </div>
            </div>

            <div className="mbook-modal-footer">
              <button
                type="button"
                className="mbook-btn"
                onClick={() => setIsBookModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="mbook-btn mbook-btn-primary">
                Create Book
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Primary Profile Birth Input Modal */}
      <BirthDetailsModal
        isOpen={isNewPrimaryModalOpen}
        title="➕ Add Primary Profile"
        onClose={() => setIsNewPrimaryModalOpen(false)}
        showTabs={false}
        name={newPrimaryName}
        onNameChange={setNewPrimaryName}
        nameLabel="Full Name *"
        namePlaceholder="e.g. Sravani, Karthik..."
        gender={newPrimaryGender}
        onGenderChange={setNewPrimaryGender}
        date={newPrimaryDate}
        onDateChange={setNewPrimaryDate}
        time={newPrimaryTime}
        onTimeChange={setNewPrimaryTime}
        category={newPrimaryCategory}
        onCategoryChange={setNewPrimaryCategory}
        allCities={allCities}
        cityKey={newPrimaryCityKey}
        onSelectCity={(key) => setNewPrimaryCityKey(key)}
        showManualCoords={newPrimaryManualCoords}
        onShowManualCoordsChange={setNewPrimaryManualCoords}
        manualPlaceName={newPrimaryPlaceName}
        onManualPlaceNameChange={setNewPrimaryPlaceName}
        manualLatitude={newPrimaryLat}
        onManualLatitudeChange={setNewPrimaryLat}
        manualLongitude={newPrimaryLon}
        onManualLongitudeChange={setNewPrimaryLon}
        manualTzOffset={newPrimaryTzOffset}
        onManualTzOffsetChange={setNewPrimaryTzOffset}
        displayPlace={
          newPrimaryManualCoords && newPrimaryPlaceName
            ? newPrimaryPlaceName
            : cityByKey(newPrimaryCityKey)?.name || newPrimaryPlaceName || "Hyderabad"
        }
        onOpenMap={() => setIsNewPrimaryMapOpen(true)}
        gotram={newPrimaryGotram}
        gotraId={newPrimaryGotraId}
        onGotramChange={(text, gId) => {
          setNewPrimaryGotram(text);
          setNewPrimaryGotraId(gId);
        }}
        notes={newPrimaryNotes}
        onNotesChange={setNewPrimaryNotes}
        statusMessage={newPrimaryError}
        primaryActionLabel="Save Profile"
        onPrimaryAction={handleSaveNewPrimaryProfile}
        secondaryActionLabel="Cancel"
        onSecondaryAction={() => setIsNewPrimaryModalOpen(false)}
      />

      <MapLocationModal
        isOpen={isNewPrimaryMapOpen}
        onClose={() => setIsNewPrimaryMapOpen(false)}
        currentCity={cityByKey(newPrimaryCityKey)}
        onSelectCity={(newCityKey) => {
          setCityRefreshTick((t) => t + 1);
          const city = cityByKey(newCityKey);
          setNewPrimaryCityKey(newCityKey);
          setNewPrimaryManualCoords(false);
          setNewPrimaryPlaceName(city.name);
          setNewPrimaryLat(city.latitude);
          setNewPrimaryLon(city.longitude);
          setNewPrimaryTzOffset(utcOffsetHours(city.timeZone, new Date()));
          setIsNewPrimaryMapOpen(false);
        }}
      />

      {/* Add / Edit Match Modal */}
      {isEntryModalOpen && (
        <div
          className="mbook-modal-backdrop mbook-screen-only"
          role="dialog"
          aria-modal="true"
          aria-label={entryForm.id ? "Edit Match" : "Add Match"}
        >
          <form className="mbook-modal" onSubmit={handleSaveEntry}>
            <div className="mbook-modal-header">
              <div>
                <h2 style={{ margin: 0 }}>
                  {entryForm.id ? "✏️ Edit Match Entry" : "➕ Add Match to Book"}
                </h2>
                <div className="mbook-entry-sub">
                  Auto-set as <strong>{defaultMatchGender}</strong> match
                  {primaryProfile ? ` for ${primaryProfile.name}` : ""}
                </div>
              </div>
              <button
                type="button"
                className="mbook-modal-close"
                aria-label="Close modal"
                onClick={() => setIsEntryModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <div className="mbook-modal-body">
              {availableMatchProfiles.length > 0 && (
                <div className="mbook-field">
                  <label htmlFor="mbook-saved-profile-pick">
                    Pick from Saved Profiles (Optional — or enter manually below)
                  </label>
                  <select
                    id="mbook-saved-profile-pick"
                    value={selectedSavedProfileId}
                    onChange={(e) => handlePickSavedProfile(e.target.value)}
                  >
                    <option value="">-- Enter Manually --</option>
                    {availableMatchProfiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.gender} • {displayBirthDate(p.date)} •{" "}
                        {p.placeName || cityByKey(p.cityKey).name})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="mbook-form-grid">
                <div className="mbook-field">
                  <label>Full Name *</label>
                  <input
                    type="text"
                    required
                    value={entryForm.name}
                    onChange={(e) => setEntryForm({ ...entryForm, name: e.target.value })}
                  />
                </div>
                <div className="mbook-field">
                  <label>Status</label>
                  <select
                    value={entryForm.status}
                    onChange={(e) => {
                      if (e.target.value === "__manage__") {
                        setIsStatusManagerOpen(true);
                        return;
                      }
                      setEntryForm({ ...entryForm, status: e.target.value as MatchStatus });
                    }}
                  >
                    {matchStatuses.map((st) => (
                      <option key={st.value} value={st.value}>
                        {st.icon} {st.label}
                      </option>
                    ))}
                    <option value="__manage__">➕ Add / Manage Categories...</option>
                  </select>
                </div>
                <div className="mbook-field">
                  <label>Date of Birth *</label>
                  <input
                    type="date"
                    required
                    value={entryForm.date}
                    onChange={(e) => setEntryForm({ ...entryForm, date: e.target.value })}
                  />
                </div>
                <div className="mbook-field">
                  <label>Time of Birth *</label>
                  <input
                    type="time"
                    step="1"
                    required
                    value={entryForm.time}
                    onChange={(e) => setEntryForm({ ...entryForm, time: e.target.value })}
                  />
                </div>
                <div className="mbook-field" style={{ gridColumn: "1 / -1" }}>
                  <label>Birth Place (City / Open Maps)</label>
                  <div className="mbook-place-row">
                    <select
                      value={entryForm.cityKey}
                      onChange={(e) =>
                        setEntryForm({
                          ...entryForm,
                          cityKey: e.target.value,
                          manualCoords: false,
                          placeName: undefined,
                          latitude: undefined,
                          longitude: undefined,
                          timezoneOffset: undefined,
                        })
                      }
                    >
                      {allCities.map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="mbook-btn"
                      onClick={() => setIsMapModalOpen(true)}
                      title="Search place on OpenStreetMap to get exact Latitude & Longitude"
                    >
                      🗺️ Search
                    </button>
                  </div>
                  <span style={{ fontSize: "0.75rem", color: "var(--jk-text-muted)" }}>
                    Coords:{" "}
                    {(entryForm.manualCoords && typeof entryForm.latitude === "number"
                      ? entryForm.latitude
                      : selectedCityObj.latitude
                    ).toFixed(4)}
                    °,{" "}
                    {(entryForm.manualCoords && typeof entryForm.longitude === "number"
                      ? entryForm.longitude
                      : selectedCityObj.longitude
                    ).toFixed(4)}
                    ° ({entryForm.placeName || selectedCityObj.name})
                  </span>
                </div>
              </div>

              <div className="mbook-form-grid">
                <div className="mbook-field">
                  <label>Whatsapp Number</label>
                  <input
                    type="tel"
                    placeholder="e.g., 9876543210 or +91 9876543210"
                    value={entryForm.phone}
                    onChange={(e) => setEntryForm({ ...entryForm, phone: e.target.value })}
                  />
                </div>
                <div className="mbook-field">
                  <label>Contact Person</label>
                  <input
                    type="text"
                    placeholder="e.g., Father (Ramesh) / Broker"
                    value={entryForm.contactPerson}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, contactPerson: e.target.value })
                    }
                  />
                </div>
                <div className="mbook-field">
                  <label>Matrimony Center / Source</label>
                  <input
                    type="text"
                    placeholder="e.g., Sri Sai Matrimony"
                    value={entryForm.sourceCenter}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, sourceCenter: e.target.value })
                    }
                  />
                </div>
                <div className="mbook-field">
                  <label>Center Reference ID</label>
                  <input
                    type="text"
                    placeholder="e.g., SSM-402"
                    value={entryForm.referenceId}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, referenceId: e.target.value })
                    }
                  />
                </div>
                <div className="mbook-field full">
                  <label htmlFor="entry-gotram-input">Gotram &amp; Pravara</label>
                  <GotraAutocomplete
                    inputId="entry-gotram-input"
                    placeholder="Search Gotram or Rishi (e.g., Bharadwaja, Vasishtha)"
                    value={entryForm.gotram}
                    selectedId={entryForm.gotraId}
                    onChange={(text, gId) =>
                      setEntryForm({ ...entryForm, gotram: text, gotraId: gId })
                    }
                  />
                </div>
                <div className="mbook-field">
                  <label>Education / Job</label>
                  <input
                    type="text"
                    placeholder="e.g., Software Eng"
                    value={entryForm.educationOrJob}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, educationOrJob: e.target.value })
                    }
                  />
                </div>
                <div className="mbook-field">
                  <label>Current Location</label>
                  <input
                    type="text"
                    placeholder="e.g., Hyderabad"
                    value={entryForm.location}
                    onChange={(e) => setEntryForm({ ...entryForm, location: e.target.value })}
                  />
                </div>
              </div>

              <div className="mbook-field">
                <label>
                  <input
                    type="checkbox"
                    checked={entryForm.whatsappSameAsPhone}
                    onChange={(e) =>
                      setEntryForm({
                        ...entryForm,
                        whatsappSameAsPhone: e.target.checked,
                      })
                    }
                  />{" "}
                  WhatsApp number is same as Phone number
                </label>
              </div>

              {!entryForm.whatsappSameAsPhone && (
                <div className="mbook-field">
                  <label>Separate WhatsApp Number</label>
                  <input
                    type="tel"
                    placeholder="WhatsApp number"
                    value={entryForm.whatsappNumber}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, whatsappNumber: e.target.value })
                    }
                  />
                </div>
              )}

              <div className="mbook-field">
                <label>Parent Notes</label>
                <textarea
                  className="mbook-textarea"
                  value={entryForm.parentNotes}
                  onChange={(e) =>
                    setEntryForm({ ...entryForm, parentNotes: e.target.value })
                  }
                />
              </div>

              <div className="mbook-field">
                <label>Astrologer Remarks</label>
                <textarea
                  className="mbook-textarea"
                  value={entryForm.astrologerRemarks}
                  onChange={(e) =>
                    setEntryForm({ ...entryForm, astrologerRemarks: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="mbook-modal-footer">
              <button
                type="button"
                className="mbook-btn"
                onClick={() => setIsEntryModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="mbook-btn mbook-btn-primary">
                Save Match
              </button>
            </div>
          </form>
        </div>
      )}

      {/* OpenStreetMap Location Picker */}
      <MapLocationModal
        isOpen={isMapModalOpen}
        onClose={() => setIsMapModalOpen(false)}
        currentCity={selectedCityObj}
        onSelectCity={(newCityKey) => {
          setCityRefreshTick((t) => t + 1);
          setEntryForm((prev) => ({
            ...prev,
            cityKey: newCityKey,
            manualCoords: false,
            placeName: undefined,
            latitude: undefined,
            longitude: undefined,
            timezoneOffset: undefined,
          }));
          setIsMapModalOpen(false);
        }}
      />

      {/* Side-by-Side Comparison Modal */}
      {isCompareModalOpen && compareEntries.length >= 2 && (
        <div
          className="mbook-modal-backdrop mbook-screen-only"
          role="dialog"
          aria-modal="true"
          aria-label="Side-by-Side Match Comparison"
        >
          <div className="mbook-modal mbook-compare-modal">
            <div className="mbook-modal-header">
              <div>
                <h2 style={{ margin: 0 }}>⚖️ Side-by-Side Match Comparison</h2>
                {primaryProfile && (
                  <div className="mbook-entry-sub">
                    Primary: {primaryProfile.name}
                    {effectivePrimaryGotram ? ` (${effectivePrimaryGotram})` : ""}
                  </div>
                )}
              </div>
              <button
                type="button"
                className="mbook-modal-close"
                aria-label="Close comparison"
                onClick={() => setIsCompareModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <div className="mbook-compare-table-wrap">
              <table className="mbook-compare-table">
                <thead>
                  <tr>
                    <th className="mbook-compare-row-label">Field</th>
                    {compareEntries.map((entry) => {
                      const age = calculateAge(entry.birth.date);
                      return (
                        <th key={entry.id}>
                          {entry.birth.name}
                          {age !== null ? ` (${age}y)` : ""}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="mbook-compare-row-label">Status</td>
                    {compareEntries.map((entry) => {
                      const st = getMatchStatusMeta(entry.status, matchStatuses);
                      return (
                        <td key={entry.id}>
                          <span
                            className="mbook-status-badge"
                            style={{ color: st.color, backgroundColor: st.bgColor }}
                          >
                            {st.icon} {st.label}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Ashtakoota Score</td>
                    {compareEntries.map((entry) => {
                      const s = entrySummaries.get(entry.id);
                      return (
                        <td key={entry.id}>
                          {s ? (
                            <span
                              className={`mbook-score-badge ${getScoreBadgeClass(
                                s.ashtakuta.totalScore,
                              )}`}
                            >
                              {s.ashtakuta.totalScore} / {s.ashtakuta.maxScore}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Nakshatra &amp; Rashi</td>
                    {compareEntries.map((entry) => {
                      const s = entrySummaries.get(entry.id);
                      return (
                        <td key={entry.id}>
                          {s ? `${s.entryNakshatra} (Pada ${s.entryPada}) • ${s.entryRashi}` : "—"}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Lagna &amp; Dasha</td>
                    {compareEntries.map((entry) => {
                      const s = entrySummaries.get(entry.id);
                      return (
                        <td key={entry.id}>
                          {s ? `${s.entryLagna} • ${s.entryCurrentDasha}` : "—"}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Kuja Dosha</td>
                    {compareEntries.map((entry) => {
                      const s = entrySummaries.get(entry.id);
                      return (
                        <td key={entry.id}>
                          {s
                            ? `${s.kujaCompatible ? "✅ Compatible" : "⚠️ Check Needed"} (${s.kujaEntry.label})`
                            : "—"}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Paapa Samyam</td>
                    {compareEntries.map((entry) => {
                      const s = entrySummaries.get(entry.id);
                      return (
                        <td key={entry.id}>
                          {s
                            ? `${s.paapaSamyam.compatible ? "✅ " : "⚠️ "}${s.paapaSamyam.summary}`
                            : "—"}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Dasha Sandhi</td>
                    {compareEntries.map((entry) => {
                      const s = entrySummaries.get(entry.id);
                      return (
                        <td key={entry.id}>
                          {s
                            ? `${s.dashaSandhi.hasSandhi ? "⚠️ " : "✅ "}${s.dashaSandhi.hasSandhi
                              ? s.dashaSandhi.detail
                              : s.dashaSandhi.label
                            }`
                            : "—"}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Gotra &amp; Pravara</td>
                    {compareEntries.map((entry) => {
                      const gm = entryGotraMatches.get(entry.id);
                      return (
                        <td key={entry.id}>
                          <strong>{entry.gotram || "—"}</strong>
                          {gm && (
                            <div style={{ fontSize: "0.78rem", marginTop: "0.15rem" }}>
                              {gm.status === "different"
                                ? "✅ "
                                : gm.status === "same_pravara"
                                  ? "⚠️ "
                                  : "❌ "}
                              {gm.detail}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Education / Job</td>
                    {compareEntries.map((entry) => (
                      <td key={entry.id}>{entry.educationOrJob || "—"}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Location</td>
                    {compareEntries.map((entry) => (
                      <td key={entry.id}>{entry.location || "—"}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Contact &amp; Source</td>
                    {compareEntries.map((entry) => (
                      <td key={entry.id}>
                        {entry.contact.phone || "—"}
                        {entry.contact.sourceCenter ? (
                          <div style={{ fontSize: "0.76rem", color: "var(--jk-text-muted)" }}>
                            {entry.contact.sourceCenter}
                          </div>
                        ) : null}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Notes &amp; Remarks</td>
                    {compareEntries.map((entry) => (
                      <td key={entry.id}>
                        {entry.parentNotes && <div>Family: {entry.parentNotes}</div>}
                        {entry.astrologerRemarks && <div>Astro: {entry.astrologerRemarks}</div>}
                        {!entry.parentNotes && !entry.astrologerRemarks && "—"}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <button
                type="button"
                className="mbook-btn"
                onClick={() => triggerPrintWithScope("compare")}
                title="Print side-by-side comparison sheet"
              >
                🖨️ Print Comparison
              </button>
              <button
                type="button"
                className="mbook-btn"
                onClick={() => {
                  setCompareIds([]);
                  setIsCompareModalOpen(false);
                }}
              >
                Clear &amp; Close
              </button>
              <button
                type="button"
                className="mbook-btn mbook-btn-primary"
                onClick={() => setIsCompareModalOpen(false)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share Match to Astrologer / Friend Modal */}
      {isShareModalOpen && primaryProfile && selectedEntry && (
        <div
          className="mbook-modal-backdrop mbook-screen-only"
          onClick={() => setIsShareModalOpen(false)}
        >
          <div
            className="mbook-modal"
            style={{ maxWidth: "560px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mbook-modal-header">
              <h3 style={{ margin: 0 }}>🔗 Share Match (Astrologer / Friends)</h3>
              <button
                type="button"
                className="mbook-modal-close"
                onClick={() => setIsShareModalOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div className="mbook-modal-body">
              <div
                style={{
                  padding: "0.6rem 0.75rem",
                  borderRadius: "8px",
                  background: "rgba(34, 197, 94, 0.1)",
                  border: "1px solid rgba(34, 197, 94, 0.3)",
                  fontSize: "0.84rem",
                  marginBottom: "0.85rem",
                }}
              >
                🔒 <strong>Privacy Safe:</strong> Only Bride &amp; Groom names and birth details are
                shared. Phone number, contact person, center &amp; personal notes are{" "}
                <strong>excluded</strong>.
              </div>

              <div className="mbook-field" style={{ marginBottom: "0.85rem" }}>
                <label>Shareable Full Match URL</label>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <input
                    type="text"
                    readOnly
                    value={shareMatchUrl}
                    onClick={(e) => (e.target as HTMLInputElement).select()}
                    style={{ flex: 1, fontSize: "0.82rem" }}
                  />
                  <button
                    type="button"
                    className="mbook-btn mbook-btn-primary"
                    onClick={() => handleCopyShareValue(shareMatchUrl, "url")}
                  >
                    {copiedShareUrl ? "✅ Copied" : "📋 Copy URL"}
                  </button>
                </div>
              </div>

              <div className="mbook-field" style={{ marginBottom: "0.75rem" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.5rem",
                    marginBottom: "0.25rem",
                  }}
                >
                  <label htmlFor="mbook-custom-share-msg" style={{ margin: 0 }}>
                    Custom Message (Optional)
                  </label>
                  <button
                    type="button"
                    className="mbook-btn"
                    style={{ padding: "0.2rem 0.55rem", fontSize: "0.78rem" }}
                    onClick={() => setCustomShareMessage(astrologerShareMessage)}
                  >
                    ✨ Insert Summary
                  </button>
                </div>
                <textarea
                  id="mbook-custom-share-msg"
                  rows={5}
                  value={customShareMessage}
                  onChange={(e) => setCustomShareMessage(e.target.value)}
                  placeholder="Type your custom message here (optional) — Match URL is included automatically..."
                  style={{ fontSize: "0.84rem", lineHeight: 1.45, resize: "vertical" }}
                />
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                <a
                  href={buildWhatsAppShareUrl(finalShareMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mbook-btn mbook-btn-wa"
                >
                  💬 Share via WhatsApp
                </a>
                <button
                  type="button"
                  className="mbook-btn"
                  disabled={!finalShareMessage}
                  onClick={() => handleCopyShareValue(finalShareMessage, "msg")}
                >
                  {copiedShareMsg ? "✅ Message Copied" : "📋 Copy Message"}
                </button>
                {selectedSummary && (
                  <button
                    type="button"
                    className="mbook-btn"
                    onClick={() => {
                      setIsShareModalOpen(false);
                      setIsReportModalOpen(true);
                    }}
                  >
                    📄 Compatibility PDF
                  </button>
                )}
              </div>
            </div>
            <div className="mbook-modal-footer">
              <button
                type="button"
                className="mbook-btn"
                onClick={() => setIsShareModalOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3-Language User Guide Modal */}
      {isGuideModalOpen && (() => {
        const guide = MATRIMONY_GUIDE_CONTENT[guideLang];
        return (
          <div
            className="mbook-modal-backdrop mbook-screen-only"
            onClick={() => setIsGuideModalOpen(false)}
          >
            <div
              className="mbook-modal"
              style={{ maxWidth: "680px", maxHeight: "88vh", display: "flex", flexDirection: "column" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mbook-modal-header">
                <h3 style={{ margin: 0 }}>📖 {guide.modalTitle}</h3>
                <button
                  type="button"
                  className="mbook-modal-close"
                  onClick={() => setIsGuideModalOpen(false)}
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>
              <div className="mbook-modal-body" style={{ overflowY: "auto" }}>
                <div
                  style={{
                    display: "flex",
                    gap: "0.45rem",
                    flexWrap: "wrap",
                    marginBottom: "0.85rem",
                  }}
                >
                  {(["en", "te", "kn"] as GuideLang[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      className={`mbook-btn ${guideLang === lang ? "mbook-btn-primary" : ""}`}
                      onClick={() => setGuideLang(lang)}
                    >
                      {MATRIMONY_GUIDE_CONTENT[lang].langLabel}
                    </button>
                  ))}
                </div>

                <p
                  style={{
                    margin: "0 0 0.9rem",
                    fontSize: "0.88rem",
                    lineHeight: 1.5,
                    color: "var(--jk-text-secondary)",
                  }}
                >
                  {guide.intro}
                </p>

                <div style={{ display: "flex", flexDirection: "column", gap: "0.8rem" }}>
                  {guide.sections.map((sec) => (
                    <div
                      key={sec.title}
                      style={{
                        padding: "0.7rem 0.85rem",
                        borderRadius: "10px",
                        border: "1px solid var(--jk-border-light, #e2e8f0)",
                        background: "var(--jk-bg-subtle, #f8fafc)",
                      }}
                    >
                      <h4 style={{ margin: "0 0 0.4rem", fontSize: "0.92rem" }}>{sec.title}</h4>
                      <ul
                        style={{
                          margin: 0,
                          paddingLeft: "1.15rem",
                          fontSize: "0.84rem",
                          lineHeight: 1.5,
                          display: "flex",
                          flexDirection: "column",
                          gap: "0.25rem",
                        }}
                      >
                        {sec.steps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                <p
                  style={{
                    margin: "0.9rem 0 0",
                    padding: "0.6rem 0.75rem",
                    borderRadius: "8px",
                    background: "rgba(217, 119, 6, 0.08)",
                    border: "1px solid rgba(217, 119, 6, 0.25)",
                    fontSize: "0.82rem",
                    lineHeight: 1.45,
                  }}
                >
                  {guide.footerNote}
                </p>
              </div>
              <div className="mbook-modal-footer">
                <button
                  type="button"
                  className="mbook-btn mbook-btn-primary"
                  onClick={() => setIsGuideModalOpen(false)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Print Options Modal */}
      {isPrintModalOpen && activeBook && (
        <div
          className="mbook-modal-backdrop mbook-screen-only"
          onClick={() => setIsPrintModalOpen(false)}
        >
          <div
            className="mbook-modal"
            style={{ maxWidth: "420px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mbook-modal-header">
              <h3 style={{ margin: 0 }}>🖨️ Print Matrimony Book</h3>
              <button
                type="button"
                className="mbook-modal-close"
                onClick={() => setIsPrintModalOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div className="mbook-modal-body">
              <div className="mbook-field" style={{ marginBottom: "0.75rem" }}>
                <label htmlFor="mbook-print-scope-select">Select Category to Print</label>
                <select
                  id="mbook-print-scope-select"
                  className="mbook-select"
                  value={printScope}
                  onChange={(e) => setPrintScope(e.target.value as PrintScope)}
                  style={{ width: "100%" }}
                >
                  <option value="all">
                    All Matches ({activeBook.entries.length})
                  </option>
                  {matchStatuses.map((st) => {
                    const count = activeBook.entries.filter((e) => e.status === st.value).length;
                    return (
                      <option key={st.value} value={st.value}>
                        {st.icon} {st.label} ({count})
                      </option>
                    );
                  })}
                  {compareEntries.length > 0 && (
                    <option value="compare">
                      ⚖️ Compared Selection ({compareEntries.length})
                    </option>
                  )}
                </select>
              </div>
              <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--jk-text-muted)" }}>
                {printEntries.length > 0
                  ? `${printEntries.length} match(es) ready to print.`
                  : "No matches in this category."}
              </p>
            </div>
            <div className="mbook-modal-footer">
              <button
                type="button"
                className="mbook-btn"
                onClick={() => setIsPrintModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="mbook-btn mbook-btn-primary"
                disabled={printEntries.length === 0}
                onClick={() => triggerPrintWithScope(printScope)}
              >
                🖨️ Print Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Compatibility Report PDF Modal */}
      {isReportModalOpen && reportPrintData && (
        <Suspense fallback={null}>
          <MatchingPrintModal
            isOpen={isReportModalOpen}
            onClose={() => setIsReportModalOpen(false)}
            boy={reportPrintData.boy}
            girl={reportPrintData.girl}
            ashtakuta={reportPrintData.ashtakuta}
            ayanamshaLabel={reportPrintData.ayanamshaLabel}
          />
        </Suspense>
      )}

      {/* Match Category Manager Modal */}
      <CategoryManagerModal
        isOpen={isStatusManagerOpen}
        title="Manage Match Categories"
        items={matchStatuses}
        protectedValue="new"
        protectedLabel="New"
        onClose={() => setIsStatusManagerOpen(false)}
        onSave={handleSaveMatchStatuses}
        onResetDefaults={() => DEFAULT_MATCH_STATUS_LIST}
      />

      {/* Compact Black & White Text-Oriented Print Sheet */}
      {activeBook && (
        <section className="mbook-print-sheet" aria-label="Printable Matrimony Book">
          <h1 className="mbook-print-title">
            {activeBook.title}
            {printScope === "all"
              ? ""
              : printScope === "compare"
                ? " — Side-by-Side Comparison"
                : ` — ${getMatchStatusMeta(printScope, matchStatuses).label}`}
          </h1>
          <p className="mbook-print-primary">
            {primaryProfile
              ? `Primary: ${primaryProfile.name} (${primaryProfile.gender}) | DOB: ${displayBirthDate(primaryProfile.date)} ${primaryProfile.time}${primaryAstro
                ? ` | ${primaryAstro.nakshatraName} (Pada ${primaryAstro.pada}), ${primaryAstro.rashiName}`
                : ""
              }`
              : "Primary Profile: Not selected"}{" "}
            | Matches: {printEntries.length}
          </p>

          <table className="mbook-print-table">
            <colgroup>
              <col style={{ width: "4%" }} />
              <col style={{ width: "23%" }} />
              <col style={{ width: "25%" }} />
              <col style={{ width: "8%" }} />
              <col style={{ width: "40%" }} />
            </colgroup>
            <thead>
              <tr>
                <th>#</th>
                <th>Name / DOB / Place</th>
                <th>Nakshatra / Rashi / Kuja</th>
                <th>Score</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {printEntries.map((entry, idx) => {
                const summary = entrySummaries.get(entry.id) ?? null;
                const gm = entryGotraMatches.get(entry.id) ?? null;
                const age = calculateAge(entry.birth.date);
                const place = entry.birth.placeName || cityByKey(entry.birth.cityKey).name;
                return (
                  <tr key={entry.id}>
                    <td>{idx + 1}</td>
                    <td>
                      <strong>{entry.birth.name}</strong>
                      {age !== null ? ` (${age}y)` : ""}
                      <br />
                      {displayBirthDate(entry.birth.date)} {entry.birth.time}
                      <br />
                      {place}
                      {entry.gotram ? ` | Gotram: ${entry.gotram}` : ""}
                      {gm ? ` (${gm.label})` : ""}
                      {entry.educationOrJob ? ` | ${entry.educationOrJob}` : ""}
                    </td>
                    <td>
                      {summary ? (
                        <>
                          {summary.entryNakshatra} ({summary.entryPada})
                          <br />
                          {summary.entryRashi} | Lagna: {summary.entryLagna}
                          <br />
                          Kuja: {summary.kujaCompatible ? "Compatible" : "Check"} (
                          {summary.kujaEntry.label})
                          <br />
                          Paapa: {summary.paapaSamyam.summary}
                          <br />
                          Sandhi: {summary.dashaSandhi.label}
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      {summary
                        ? `${summary.ashtakuta.totalScore}/${summary.ashtakuta.maxScore}`
                        : "—"}
                    </td>
                    <td style={{ whiteSpace: "pre-wrap" }}>
                      {entry.astrologerRemarks?.trim() || "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="mbook-print-disclaimer">
            <p style={{ margin: "0 0 3pt" }}>
              <strong>Gentle Note:</strong> The e-Jataka Matrimony Book is humbly offered as a free,
              personal note-keeping and astrological calculation aid for parents and families. It
              does not provide or promote any matchmaking, matrimonial, or paid consultation
              services.
            </p>
            <p style={{ margin: 0 }}>
              The numerical scores and astrological calculations presented here are intended for
              reference only and should not be the sole basis for marriage decisions. Families are
              respectfully encouraged to exercise thoughtful discernment, consider mutual
              understanding, personal values, practical circumstances, and the willing consent of
              both individuals, and seek guidance from a trusted family astrologer if desired before
              making any final decisions.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
