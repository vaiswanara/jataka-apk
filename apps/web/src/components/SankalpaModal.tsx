import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { type PanchangSnapshot, type BirthPanchanga } from "../engine/panchangam";
import { type VedicCalendarDetails } from "../lib/panchangaMath";
import "../styles/sankalpaModal.css";

export type SankalpaLanguage = "en" | "kn" | "te";

interface SankalpaModalProps {
  isOpen: boolean;
  onClose: () => void;
  dateStr: string;
  timeStr: string;
  cityName: string;
  panchang: PanchangSnapshot;
  vedicCalendar: VedicCalendarDetails;
  instantPanchanga?: BirthPanchanga;
  weekday: number;
}

const TITHI_NAMES_SANSKRIT_EN = [
  "Prathama", "Dvitiya", "Tritiya", "Chaturthi", "Panchami",
  "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami",
  "Ekadashi", "Dvadashi", "Trayodashi", "Chaturdashi", "Purnima",
  "Prathama", "Dvitiya", "Tritiya", "Chaturthi", "Panchami",
  "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami",
  "Ekadashi", "Dvadashi", "Trayodashi", "Chaturdashi", "Amavasya",
];

const TITHI_NAMES_SANSKRIT_TE = [
  "ప్రథమా", "ద్వితీయా", "తృతీయా", "చతుర్థీ", "పంచమీ",
  "షష్ఠీ", "సప్తమీ", "అష్టమీ", "నవమీ", "దశమీ",
  "ఏకాదశీ", "ద్వాదశీ", "త్రయోదశీ", "చతుర్దశీ", "పూర్ణిమా",
  "ప్రథమా", "ద్వితీయా", "తృతీయా", "చతుర్థీ", "పంచమీ",
  "షష్ఠీ", "సప్తమీ", "అష్టమీ", "నవమీ", "దశమీ",
  "ఏకాదశీ", "ద్వాదశీ", "త్రయోదశీ", "చతుర్దశీ", "అమావాస్యా",
];

const TITHI_NAMES_SANSKRIT_KN = [
  "ಪ್ರಥಮಾ", "ದ್ವಿತೀಯಾ", "ತೃತೀಯಾ", "ಚತುರ್ಥೀ", "ಪಂಚಮೀ",
  "ಷಷ್ಠೀ", "ಸಪ್ತಮೀ", "ಅಷ್ಟಮೀ", "ನವಮೀ", "ದಶಮೀ",
  "ಏಕಾದಶೀ", "ದ್ವಾದಶೀ", "ತ್ರಯೋದಶೀ", "ಚತುರ್ದಶೀ", "ಪೂರ್ಣಿಮಾ",
  "ಪ್ರಥಮಾ", "ದ್ವಿತೀಯಾ", "ತೃತೀಯಾ", "ಚತುರ್ಥೀ", "ಪಂಚಮೀ",
  "ಷಷ್ಠೀ", "ಸಪ್ತಮೀ", "ಅಷ್ಟಮೀ", "ನವಮೀ", "ದಶಮೀ",
  "ಏಕಾದಶೀ", "ದ್ವಾದಶೀ", "ತ್ರಯೋದಶೀ", "ಚತುರ್ದಶೀ", "ಅಮಾವಾಸ್ಯಾ",
];

// Vedic Sankalpa Vara names
const SANKALPA_VARAS_EN = [
  "Bhanu", "Soma", "Bhauma", "Soumya", "Guru", "Bhrigu", "Sthira"
];

const SANKALPA_VARAS_TE = [
  "భాను", "సోమ", "భౌమ", "సౌమ్య", "గురు", "భృగు", "స్థిర"
];

const SANKALPA_VARAS_KN = [
  "ಭಾನು", "ಸೋಮ", "ಭೌಮ", "ಸೌಮ್ಯ", "ಗುರು", "ಭೃಗು", "ಸ್ಥಿರ"
];

const RUTUS_EN = ["Vasanta", "Greeshma", "Varsha", "Sharad", "Hemanta", "Shishira"];
const RUTUS_TE = ["వసంత", "గ్రీష్మ", "వర్ష", "శరద్", "హేమంత", "శిశిర"];
const RUTUS_KN = ["ವಸಂತ", "ಗ್ರೀಷ್ಮ", "ವರ್ಷ", "ಶರದ್", "ಹೇಮಂತ", "ಶಿಶಿರ"];

const NAKSHATRAS_EN = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
  "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
  "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Moola", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha",
  "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
];

const NAKSHATRAS_TE = [
  "అశ్విని", "భరణి", "కృత్తిక", "రోహిణి", "మృగశిర", "ఆరుద్ర",
  "పునర్వసు", "పుష్యమి", "ఆశ్లేష", "మఖ", "పూర్వ ఫల్గుని", "ఉత్తర ఫల్గుని",
  "హస్త", "చిత్త", "స్వాతి", "విశాఖ", "అనూరాధ", "జ్యేష్ఠ",
  "మూల", "పూర్వాషాఢ", "ఉత్తరాషాఢ", "శ్రవణం", "ధనిష్ట", "శతభిషం",
  "పూర్వాభాద్ర", "ఉత్తరాభాద్ర", "రేవతి",
];

const NAKSHATRAS_KN = [
  "ಅಶ್ವಿನಿ", "ಭರಣಿ", "ಕೃತ್ತಿಕಾ", "ರೋಹಿಣಿ", "ಮೃಗಶಿರಾ", "ಆರಿದ್ರಾ",
  "ಪುನರ್ವಸು", "ಪುಷ್ಯ", "ಆಶ್ಲೇಷಾ", "ಮಘಾ", "ಪೂರ್ವ ಫಲ್ಗುಣಿ", "ಉತ್ತರ ಫಲ್ಗುಣಿ",
  "ಹಸ್ತಾ", "ಚಿತ್ತಾ", "ಸ್ವಾತಿ", "ವಿಶಾಖಾ", "ಅನುರಾಧಾ", "ಜ್ಯೇಷ್ಠಾ",
  "ಮೂಲಾ", "ಪೂರ್ವಾಷಾಢಾ", "ಉತ್ತರಾಷಾಢಾ", "ಶ್ರವಣ", "ಧನಿಷ್ಠಾ", "ಶತಭಿಷಾ",
  "ಪೂರ್ವಾಭಾದ್ರಾ", "ಉತ್ತರಾಭಾದ್ರಾ", "ರೇವತಿ",
];

const YOGAS_EN = [
  "Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana",
  "Atiganda", "Sukarma", "Dhriti", "Shula", "Ganda",
  "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra",
  "Siddhi", "Vyatipata", "Variyan", "Parigha", "Shiva",
  "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma",
  "Aindra", "Vaidhriti",
];

const YOGAS_TE = [
  "విష్కంభ", "ప్రీతి", "ఆయుష్మాన్", "సౌభాగ్య", "శోభన",
  "అతిగండ", "సుకర్మ", "ధృతి", "శూల", "గండ",
  "వృద్ధి", "ధ్రువ", "వ్యాఘాత", "హర్షణ", "వజ్ర",
  "సిద్ధి", "వ్యతీపాత", "వరీయాన్", "పరిఘ", "శివ",
  "సిద్ధ", "సాధ్య", "శుభ", "శుక్ల", "బ్రహ్మ",
  "ఐంద్ర", "వైధృతి",
];

const YOGAS_KN = [
  "ವಿಷ್ಕಂಭ", "ಪ್ರೀತಿ", "ಆಯುಷ್ಮಾನ್", "ಸೌಭಾಗ್ಯ", "ಶೋಭನ",
  "ಅತಿಗಂಡ", "ಸುಕರ್ಮ", "ಧೃತಿ", "ಶೂಲ", "ಗಂಡ",
  "ವೃದ್ಧಿ", "ಧ್ರುವ", "ವ್ಯಾಘಾತ", "ಹರ್ಷಣ", "ವಜ್ರ",
  "ಸಿದ್ಧಿ", "ವ್ಯತೀಪಾತ", "ವರೀಯಾನ್", "ಪರಿಘ", "ಶಿವ",
  "ಸಿದ್ಧ", "ಸಾಧ್ಯ", "ಶುಭ", "ಶುಕ್ಲ", "ಬ್ರಹ್ಮ",
  "ಐಂದ್ರ", "ವೈಧೃತಿ",
];

const KARANAS_EN = [
  "Bava", "Balava", "Kaulava", "Taitila", "Garaja",
  "Vanija", "Vishti", "Shakuni", "Chatushpada", "Naga", "Kimstughna",
];

const KARANAS_TE = [
  "బవ", "బాలవ", "కౌలవ", "తైతిల", "గరజ",
  "వణిజ", "విష్టి", "శకుని", "చతుష్పాద", "నాగ", "కింస్తుఘ్నం",
];

const KARANAS_KN = [
  "ಬವ", "ಬಾಲವ", "ಕೌಲವ", "ತೈತಿಲ", "ಗರಜ",
  "ವಣಿಜ", "ವಿಷ್ಟಿ", "ಶಕುನಿ", "ಚತುಷ್ಪಾದ", "ನಾಗ", "ಕಿಂಸ್ತುಘ್ನ",
];

export default function SankalpaModal({
  isOpen,
  onClose,
  dateStr,
  panchang,
  vedicCalendar,
  instantPanchanga,
  weekday,
}: SankalpaModalProps) {
  // Persisted language selection: English, Kannada, Telugu
  const [lang, setLang] = useState<SankalpaLanguage>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("ejataka-sankalpa-lang") as SankalpaLanguage;
      if (saved === "en" || saved === "kn" || saved === "te") return saved;
    }
    return "en"; // Factory Default: English
  });

  const [copied, setCopied] = useState(false);

  const handleLangChange = (newLang: SankalpaLanguage) => {
    setLang(newLang);
    try {
      localStorage.setItem("ejataka-sankalpa-lang", newLang);
    } catch {}
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  // Variables for Sankalpa
  const tithiIdx = Math.max(0, Math.min(29, panchang.tithi.index - 1));
  const isShukla = panchang.tithi.index <= 15;
  const isUttarayana = vedicCalendar.ayana.index === 0;

  const nakshatraIndex = (instantPanchanga ? instantPanchanga.nakshatra.index : panchang.nakshatra.index) - 1;
  const nakshatraVal =
    nakshatraIndex >= 0 && nakshatraIndex < 27
      ? (lang === "te"
          ? NAKSHATRAS_TE[nakshatraIndex]
          : lang === "kn"
          ? NAKSHATRAS_KN[nakshatraIndex]
          : NAKSHATRAS_EN[nakshatraIndex])
      : (instantPanchanga ? instantPanchanga.nakshatra.name : panchang.nakshatra.name);

  const yogaIndex = (panchang.yoga.index ?? 1) - 1;
  const yogaVal =
    yogaIndex >= 0 && yogaIndex < 27
      ? (lang === "te"
          ? YOGAS_TE[yogaIndex]
          : lang === "kn"
          ? YOGAS_KN[yogaIndex]
          : YOGAS_EN[yogaIndex])
      : panchang.yoga.name;

  const rawKaranaName = (instantPanchanga ? instantPanchanga.karana.name : panchang.karana.name) || "";
  const kClean = rawKaranaName.trim().toLowerCase();
  const kIdx = [
    "bava", "balava", "kaulava", "taitila", "gara",
    "vanija", "vishti", "shakuni", "chatushpada", "naga", "kimstughna",
  ].findIndex((k) => kClean.includes(k));

  const karanaVal =
    kIdx !== -1
      ? (lang === "te"
          ? KARANAS_TE[kIdx]
          : lang === "kn"
          ? KARANAS_KN[kIdx]
          : KARANAS_EN[kIdx])
      : rawKaranaName;

  // Dynamic values for display
  const samvatsaraVal =
    lang === "te"
      ? vedicCalendar.samvatsara.teluguName
      : lang === "kn"
      ? vedicCalendar.samvatsara.kannadaName
      : vedicCalendar.samvatsara.name;

  const ayanaVal =
    lang === "te"
      ? (isUttarayana ? "ఉత్తర" : "దక్షిణ")
      : lang === "kn"
      ? (isUttarayana ? "ಉತ್ತರ" : "ದಕ್ಷಿಣ")
      : (isUttarayana ? "Uttara" : "Dakshina");

  const rutuVal =
    lang === "te"
      ? RUTUS_TE[vedicCalendar.rutu.index]
      : lang === "kn"
      ? RUTUS_KN[vedicCalendar.rutu.index]
      : RUTUS_EN[vedicCalendar.rutu.index];

  const masaVal =
    lang === "te"
      ? vedicCalendar.masa.teluguName
      : lang === "kn"
      ? vedicCalendar.masa.kannadaName
      : vedicCalendar.masa.name;

  const pakshaVal =
    lang === "te"
      ? (isShukla ? "శుక్ల" : "కృష్ణ")
      : lang === "kn"
      ? (isShukla ? "ಶುಕ್ಲ" : "ಕೃಷ್ಣ")
      : (isShukla ? "Shukla" : "Krishna");

  const tithiVal =
    lang === "te"
      ? TITHI_NAMES_SANSKRIT_TE[tithiIdx]
      : lang === "kn"
      ? TITHI_NAMES_SANSKRIT_KN[tithiIdx]
      : TITHI_NAMES_SANSKRIT_EN[tithiIdx];

  const varaVal =
    lang === "te"
      ? SANKALPA_VARAS_TE[weekday]
      : lang === "kn"
      ? SANKALPA_VARAS_KN[weekday]
      : SANKALPA_VARAS_EN[weekday];

  // Plain text version for clipboard copying
  const getPlainCopyText = () => {
    if (lang === "te") {
      return `శ్రీ ${samvatsaraVal} నామ సంవత్సరే,\n${ayanaVal} అయనే, ${rutuVal} ఋతౌ,\n${masaVal} మాసే, ${pakshaVal} పక్షే,\n${tithiVal} తిథౌ, ${varaVal} వాసరే,\n${nakshatraVal} నక్షత్ర యుక్తాయాం,\n${yogaVal} యోగే, ${karanaVal} కరణే...\n\nఏవం గుణ విశేషణ విశిష్టాయాం శుభతిథౌ`;
    }
    if (lang === "kn") {
      return `ಶ್ರೀ ${samvatsaraVal} ನಾಮ ಸಂವತ್ಸರೇ,\n${ayanaVal} ಅಯನೇ, ${rutuVal} ಋತೌ,\n${masaVal} ಮಾಸೇ, ${pakshaVal} ಪಕ್ಷೇ,\n${tithiVal} ತಿಥೌ, ${varaVal} ವಾಸರೇ,\n${nakshatraVal} ನಕ್ಷತ್ರ ಯುಕ್ತಾಯಾಂ,\n${yogaVal} ಯೋಗೇ, ${karanaVal} ಕರಣೇ...\n\nಏವಂ ಗುಣ ವಿಶೇಷಣ ವಿಶಿಷ್ಟಾಯಾಂ ಶುಭತಿಥೌ`;
    }
    return `Sri ${samvatsaraVal} Naama Samvatsare,\n${ayanaVal} Aayane, ${rutuVal} Rutou,\n${masaVal} Maase, ${pakshaVal} Pakshe,\n${tithiVal} Tithou, ${varaVal} Vaasare,\n${nakshatraVal} Nakshatra Yuktaayaam,\n${yogaVal} Yoge, ${karanaVal} Karane...\n\nevam guna visheshana vishishthaayaam`;
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(getPlainCopyText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return createPortal(
    <div className="sankalpa-modal-overlay" onClick={onClose}>
      <div
        className="sankalpa-modal-container"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Daily Sankalpam"
      >
        {/* Top Header with Centered Language Switcher Tabs */}
        <header className="sankalpa-modal-header">
          <div className="sankalpa-header-spacer" />

          {/* Top Center Language Tabs */}
          <div className="sankalpa-lang-tabs" role="tablist" aria-label="Select Language">
            <button
              type="button"
              className={`sankalpa-lang-btn ${lang === "en" ? "active" : ""}`}
              onClick={() => handleLangChange("en")}
              role="tab"
              aria-selected={lang === "en"}
            >
              English
            </button>
            <button
              type="button"
              className={`sankalpa-lang-btn ${lang === "kn" ? "active" : ""}`}
              onClick={() => handleLangChange("kn")}
              role="tab"
              aria-selected={lang === "kn"}
            >
              ಕನ್ನಡ
            </button>
            <button
              type="button"
              className={`sankalpa-lang-btn ${lang === "te" ? "active" : ""}`}
              onClick={() => handleLangChange("te")}
              role="tab"
              aria-selected={lang === "te"}
            >
              తెలుగు
            </button>
          </div>

          {/* Close button */}
          <button
            type="button"
            className="sankalpa-btn-close"
            onClick={onClose}
            aria-label="Close Sankalpa Modal"
            title="Close"
          >
            ✕
          </button>
        </header>

        {/* Clean, Elegant Display matching user's reference image */}
        <div className="sankalpa-display-card">
          {lang === "te" ? (
            <div className="sankalpa-lines-wrap font-telugu">
              <p className="sankalpa-line">
                శ్రీ <span className="sankalpa-val">{samvatsaraVal}</span> నామ సంవత్సరే,
              </p>

              <p className="sankalpa-line">
                <span className="sankalpa-val">{ayanaVal}</span> అయనే,{" "}
                <span className="sankalpa-val">{rutuVal}</span> ఋతౌ,
              </p>

              <p className="sankalpa-line">
                <span className="sankalpa-val">{masaVal}</span> మాసే,{" "}
                <span className="sankalpa-val">{pakshaVal}</span> పక్షే,
              </p>

              <p className="sankalpa-line">
                <span className="sankalpa-val">{tithiVal}</span> తిథౌ,{" "}
                <span className="sankalpa-val">{varaVal}</span> వాసరే,
              </p>

              <p className="sankalpa-line">
                <span className="sankalpa-val">{nakshatraVal}</span> నక్షత్ర యుక్తాయాం,
              </p>

              <p className="sankalpa-line">
                <span className="sankalpa-val">{yogaVal}</span> యోగే,{" "}
                <span className="sankalpa-val">{karanaVal}</span> కరణే...
              </p>

              <p className="sankalpa-ending-line">
                ఏవం గుణ విశేషణ విశిష్టాయాం శుభతిథౌ
              </p>
            </div>
          ) : lang === "kn" ? (
            <div className="sankalpa-lines-wrap font-kannada">
              <p className="sankalpa-line">
                ಶ್ರೀ <span className="sankalpa-val">{samvatsaraVal}</span> ನಾಮ ಸಂವತ್ಸರೇ,
              </p>

              <p className="sankalpa-line">
                <span className="sankalpa-val">{ayanaVal}</span> ಅಯನೇ,{" "}
                <span className="sankalpa-val">{rutuVal}</span> ಋತೌ,
              </p>

              <p className="sankalpa-line">
                <span className="sankalpa-val">{masaVal}</span> ಮಾಸೇ,{" "}
                <span className="sankalpa-val">{pakshaVal}</span> ಪಕ್ಷೇ,
              </p>

              <p className="sankalpa-line">
                <span className="sankalpa-val">{tithiVal}</span> ತಿಥೌ,{" "}
                <span className="sankalpa-val">{varaVal}</span> ವಾಸರೇ,
              </p>

              <p className="sankalpa-line">
                <span className="sankalpa-val">{nakshatraVal}</span> ನಕ್ಷತ್ರ ಯುಕ್ತಾಯಾಂ,
              </p>

              <p className="sankalpa-line">
                <span className="sankalpa-val">{yogaVal}</span> ಯೋಗೇ,{" "}
                <span className="sankalpa-val">{karanaVal}</span> ಕರಣೇ...
              </p>

              <p className="sankalpa-ending-line">
                ಏವಂ ಗುಣ ವಿಶೇಷಣ ವಿಶಿಷ್ಟಾಯಾಂ ಶುಭತಿಥೌ
              </p>
            </div>
          ) : (
            <div className="sankalpa-lines-wrap font-english">
              <p className="sankalpa-line">
                Sri <span className="sankalpa-val">{samvatsaraVal}</span> Naama Samvatsare,
              </p>

              <p className="sankalpa-line">
                <span className="sankalpa-val">{ayanaVal}</span> Aayane,{" "}
                <span className="sankalpa-val">{rutuVal}</span> Rutou,
              </p>

              <p className="sankalpa-line">
                <span className="sankalpa-val">{masaVal}</span> Maase,{" "}
                <span className="sankalpa-val">{pakshaVal}</span> Pakshe,
              </p>

              <p className="sankalpa-line">
                <span className="sankalpa-val">{tithiVal}</span> Tithou,{" "}
                <span className="sankalpa-val">{varaVal}</span> Vaasare,
              </p>

              <p className="sankalpa-line">
                <span className="sankalpa-val">{nakshatraVal}</span> Nakshatra Yuktaayaam,
              </p>

              <p className="sankalpa-line">
                <span className="sankalpa-val">{yogaVal}</span> Yoge,{" "}
                <span className="sankalpa-val">{karanaVal}</span> Karane...
              </p>

              <p className="sankalpa-ending-line">
                evam guna visheshana vishishthaayaam
              </p>
            </div>
          )}
        </div>

        {/* Minimal Footer with Copy button */}
        <footer className="sankalpa-modal-footer">
          <span className="sankalpa-footer-date">{dateStr}</span>
          <button
            type="button"
            className={`btn-sankalpa-copy ${copied ? "copied" : ""}`}
            onClick={handleCopy}
            title="Copy Sankalpa text to clipboard"
          >
            {copied ? "✓ Copied!" : "📋 Copy"}
          </button>
        </footer>
      </div>
    </div>,
    document.body
  );
}
