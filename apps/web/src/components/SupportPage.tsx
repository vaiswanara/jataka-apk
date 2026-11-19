import { useState, type ReactNode } from "react";
import "../styles/support.css";

interface SupportPageProps {
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSidebar?: () => void;
}

type SupportLanguage = "en" | "kn" | "te";

interface LanguageContent {
  title: string;
  paragraphs: ReactNode[];
  conclusion: string;
  author: string;
  tagline: string;
  copyUpiText: string;
  copyAccText: string;
  copiedText: string;
}

const SUPPORT_LANG_CONTENT: Record<SupportLanguage, LanguageContent> = {
  en: {
    title: "Support the Learning Journey",
    paragraphs: [
      "In the traditional Bharatiya way of living, various modes of sustenance are described, each aligned with one's inner disposition and values.",
      <>
        One among them is <strong>Amṛta Vṛtti</strong> — a way of living where one receives only what is willingly offered, without asking, expecting, or influencing others in any manner.
      </>,
      <>
        This approach is rooted in contentment (<em>santoṣa</em>), trust (<em>viśvāsa</em>), and inner sufficiency. It allows knowledge and service to flow freely, without being bound by transactions or obligations.
      </>,
      <>
        In this spirit, <strong>e-PATA and e-JYOTISHA App</strong> is created as a humble effort to make the learning of Vedic Astrology accessible to students. This platform is completely free to use, and no fee is required or expected at any stage.
      </>,
      "The intention is only to share knowledge, encourage reflection, and support sincere learners on their journey.",
      "If you feel that this effort has been meaningful or beneficial to your learning, and if you wish to support it, you may do so as a voluntary offering, according to your own inner feeling.",
      "Your contribution is not a payment, nor an obligation — it is simply an expression of goodwill.",
    ],
    conclusion: "There is no expectation — only acceptance with gratitude.",
    author: "vaiswanara",
    tagline: "Offered in goodwill • Received with gratitude",
    copyUpiText: "Copy UPI Number",
    copyAccText: "Copy Account No",
    copiedText: "Copied!",
  },
  kn: {
    title: "Support the Learning Journey",
    paragraphs: [
      "ಭಾರತೀಯ ಜೀವನ ಪದ್ಧತಿಯಲ್ಲಿ ಜೀವನೋಪಾಯಕ್ಕೆ ಹಲವು ಮಾರ್ಗಗಳನ್ನು ವಿವರಿಸಲಾಗಿದೆ. ಪ್ರತಿಯೊಂದು ಮಾರ್ಗವೂ ವ್ಯಕ್ತಿಯ ಸ್ವಭಾವ ಮತ್ತು ಮೌಲ್ಯಗಳೊಂದಿಗೆ ಸಂಬಂಧ ಹೊಂದಿದೆ.",
      <>
        ಅವುಗಳಲ್ಲಿ ಒಂದು <strong>ಅಮೃತ ವೃತ್ತಿ</strong> — ಯಾವುದೇ ನಿರೀಕ್ಷೆಯಿಲ್ಲದೆ, ಕೇಳದೆ, ಒತ್ತಾಯಿಸದೆ, ಯಾರಾದರೂ ಸ್ವಯಂ ಇಚ್ಛೆಯಿಂದ ನೀಡಿದರೆ ಮಾತ್ರ ಸ್ವೀಕರಿಸುವ ಜೀವನ ವಿಧಾನ.
      </>,
      "ಇದು ಸಂತೃಪ್ತಿ, ವಿಶ್ವಾಸ ಮತ್ತು ಆಂತರಿಕ ಪೂರ್ಣತೆ ಮೇಲೆ ಆಧಾರಿತವಾಗಿದೆ. ಈ ವಿಧಾನದಲ್ಲಿ ಜ್ಞಾನ ಮತ್ತು ಸೇವೆ ವ್ಯವಹಾರಗಳಿಗಿಂತ ದೂರವಾಗಿ, ಸ್ವತಂತ್ರವಾಗಿ ಹರಿಯುತ್ತವೆ.",
      <>
        ಈ ಭಾವದಿಂದ ಪ್ರೇರಿತವಾಗಿ <strong>e-PATA and e-JYOTISHA App</strong> ಅನ್ನು ವಿದ್ಯಾರ್ಥಿಗಳಿಗೆ ಪರಿಚಯಿಸುವ ವಿನಮ್ರ ಪ್ರಯತ್ನವಾಗಿ ರೂಪಿಸಲಾಗಿದೆ. ಈ ವೇದಿಕೆ ಸಂಪೂರ್ಣ ಉಚಿತವಾಗಿದೆ — ಯಾವುದೇ ಶುಲ್ಕವನ್ನು ನಿರೀಕ್ಷಿಸಲಾಗುವುದಿಲ್ಲ.
      </>,
      "ಮುಖ್ಯ ಉದ್ದೇಶ ಜ್ಞಾನ ಹಂಚುವುದು, ಚಿಂತನೆಗೆ ಪ್ರೇರೇಪಿಸುವುದು ಮತ್ತು ಸತ್ಯಸಂಧ ವಿದ್ಯಾರ್ಥಿಗಳನ್ನು ಉತ್ತೇಜಿಸುವುದು ಮಾತ್ರ.",
      "ಈ ಪ್ರಯತ್ನವು ನಿಮಗೆ ಉಪಯುಕ್ತವಾಗಿದೆ ಎಂದು ನೀವು ಭಾವಿಸಿದರೆ, ಸ್ವಯಂ ಪ್ರೇರಣೆಯಿಂದ ವ್ಯಕ್ತವಾಗುವ ಸಹಾಯವನ್ನು ಕೇವಲ ಕೃತಜ್ಞತೆಯಿಂದ ಸ್ವೀಕರಿಸಲಾಗುತ್ತದೆ.",
      "ಇದು ಪಾವತಿ ಅಲ್ಲ, ಬಾಧ್ಯತೆ ಅಲ್ಲ — ಕೇವಲ ಒಳ್ಳೆಯ ಮನಸ್ಸಿನಿಂದ ನೀಡುವ ಆದೇಶ ಮಾತ್ರ.",
    ],
    conclusion: "ಯಾವುದೇ ನಿರೀಕ್ಷೆ ಇಲ್ಲ — ಕೇವಲ ಕೃತಜ್ಞತೆಯಿಂದ ಸ್ವೀಕಾರ ಮಾತ್ರ.",
    author: "vaiswanara",
    tagline: "ಸದ್ಭಾವದಿಂದ ನೀಡಲಾಗಿದೆ • ಕೃತಜ್ಞತೆಯಿಂದ ಸ್ವೀಕರಿಸಲಾಗುತ್ತದೆ",
    copyUpiText: "Copy UPI Number",
    copyAccText: "Copy Account No",
    copiedText: "Copied!",
  },
  te: {
    title: "Support the Learning Journey",
    paragraphs: [
      "భారతీయ జీవన విధానంలో జీవనోపాధికి అనేక విధానాలు చెప్పబడ్డాయి. ప్రతి విధానం వ్యక్తి స్వభావం, విలువలతో అనుసంధానమై ఉంటుంది.",
      <>
        వాటిలో ఒకటి <strong>అమృత వృత్తి</strong> — ఎటువంటి ఆశ లేకుండా, అడగకుండా, ఒత్తిడి చేయకుండా, ఎవరు స్వచ్ఛందంగా ఇస్తే మాత్రమే స్వీకరించే జీవన విధానం.
      </>,
      "ఇది సంతోషం (సంతృప్తి), విశ్వాసం, మరియు అంతరపూర్ణత మీద ఆధారపడింది. ఈ విధానంలో జ్ఞానం మరియు సేవ లావాదేవీలకు అతీతంగా, స్వేచ్ఛగా ప్రవహిస్తాయి.",
      <>
        ఈ భావంతో ప్రేరణ పొంది <strong>e-PATA and e-JYOTISHA App</strong> ను విద్యార్థులకు అందుబాటులోకి తీసుకురావడానికి ఒక వినమ్ర ప్రయత్నంగా రూపొందించాను. ఈ వేదిక పూర్తిగా ఉచితం — ఎటువంటి ఫీజు ఆశించబడదు.
      </>,
      "ప్రధాన ఉద్దేశ్యం జ్ఞానం పంచడం, ఆలోచనకు ప్రేరేపించడం, మరియు నిజమైన అభ్యాసకులను ప్రోత్సహించడం మాత్రమే.",
      "ఈ ప్రయత్నం మీకు ఉపయుక్తమైందని మీరు భావిస్తే, మీ హృదయం అనుమతించిన విధంగా స్వచ్ఛందంగా సహకారం అందించవచ్చు.",
      "అది చెల్లింపు కాదు, బాధ్యత కాదు — కేవలం సదుద్దేశంతో చేసే ఒక అర్పణ మాత్రమే.",
    ],
    conclusion: "ఎటువంటి నిరీక్షణ లేదు — కేవలం కృతజ్ఞతతో స్వీకారం మాత్రమే.",
    author: "vaiswanara",
    tagline: "సదుద్దేశంతో సమర్పణ • కృతజ్ఞతతో స్వీకారం",
    copyUpiText: "Copy UPI Number",
    copyAccText: "Copy Account No",
    copiedText: "Copied!",
  },
};

const UPI_NUMBER = "9482094290";
const ACCOUNT_NUMBER = "30026521646";

export default function SupportPage({
  theme = "light",
  onOpenSidebar,
}: SupportPageProps) {
  const [lang, setLang] = useState<SupportLanguage>(() => {
    try {
      const saved = localStorage.getItem("ejataka-support-lang");
      if (saved === "en" || saved === "kn" || saved === "te") return saved;
    } catch {}
    return "en";
  });

  const [copiedField, setCopiedField] = useState<"upi" | "acc" | null>(null);

  const handleLanguageChange = (newLang: SupportLanguage) => {
    setLang(newLang);
    try {
      localStorage.setItem("ejataka-support-lang", newLang);
    } catch {}
  };

  const handleCopy = async (text: string, field: "upi" | "acc") => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2200);
    } catch (e) {
      console.error("Clipboard copy failed:", e);
    }
  };

  const content = SUPPORT_LANG_CONTENT[lang];

  return (
    <div className={`jataka-app ${theme}`}>
      {/* Top Application Header consistent with other pages */}
      <header className="jataka-top-nav">
        <div className="nav-brand">
          <div className="brand-logo-wrap">
            <img src="./logo.png" alt="e-Jataka Logo" className="brand-logo-img" />
          </div>
          <div>
            <h1 className="brand-title">e-Jataka</h1>
            <p className="brand-subtitle">Offline Jyotisha App • Support</p>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="support-page-main">
        {/* Multilingual Selector above the Card */}
        <div className="support-top-bar">
          <div className="support-lang-selector" role="tablist" aria-label="Select Language">
            <button
              type="button"
              role="tab"
              aria-selected={lang === "en"}
              className={`support-lang-btn ${lang === "en" ? "active" : ""}`}
              onClick={() => handleLanguageChange("en")}
            >
              English
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={lang === "kn"}
              className={`support-lang-btn ${lang === "kn" ? "active" : ""}`}
              onClick={() => handleLanguageChange("kn")}
            >
              ಕನ್ನಡ
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={lang === "te"}
              className={`support-lang-btn ${lang === "te" ? "active" : ""}`}
              onClick={() => handleLanguageChange("te")}
            >
              తెలుగు
            </button>
          </div>
        </div>

        {/* Support Card */}
        <article className="support-card" aria-label="Support Information Card">
          <h2 className="support-card-title">{content.title}</h2>

          <div className="support-body-content">
            {content.paragraphs.map((p, idx) => (
              <p key={idx} className="support-paragraph">
                {p}
              </p>
            ))}

            <p className="support-paragraph highlight-conclusion">
              {content.conclusion}
            </p>
          </div>

          {/* Signature & Author Section */}
          <div className="support-signature">
            <div className="support-namaste-icon" aria-hidden="true">
              <svg
                width="34"
                height="34"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M12 2.5C11.4 2.5 11 2.9 11 3.5V13.5C11 14.1 11.4 14.5 12 14.5C12.6 14.5 13 14.1 13 13.5V3.5C13 2.9 12.6 2.5 12 2.5Z"
                  fill="#f59e0b"
                />
                <path
                  d="M9 4.5C8.4 4.5 8 4.9 8 5.5V13C8 13.6 8.4 14 9 14C9.6 14 10 13.6 10 13V5.5C10 4.9 9.6 4.5 9 4.5Z"
                  fill="#f97316"
                />
                <path
                  d="M15 4.5C14.4 4.5 14 4.9 14 5.5V13C14 13.6 14.4 14 15 14C15.6 14 16 13.6 16 13V5.5C16 4.9 15.6 4.5 15 4.5Z"
                  fill="#f97316"
                />
                <path
                  d="M6 7C5.4 7 5 7.4 5 8V13.5C5 14.1 5.4 14.5 6 14.5C6.6 14.5 7 14.1 7 13.5V8C7 7.4 6.6 7 6 7Z"
                  fill="#ea580c"
                />
                <path
                  d="M18 7C17.4 7 17 7.4 17 8V13.5C17 14.1 17.4 14.5 18 14.5C18.6 14.5 19 14.1 19 13.5V8C19 7.4 18.6 7 18 7Z"
                  fill="#ea580c"
                />
                <path
                  d="M5 14.5C5 17.5 8 20 12 20C16 20 19 17.5 19 14.5H5Z"
                  fill="#6366f1"
                />
                <path
                  d="M8 20H16V22H8V20Z"
                  fill="#4f46e5"
                />
              </svg>
            </div>
            <div className="support-author-name">{content.author}</div>
            <div className="support-author-tagline">{content.tagline}</div>
          </div>

          {/* Voluntary Support Image Card & Copy Buttons */}
          <div className="support-donation-box">
            <div className="support-donate-img-wrap">
              <img
                src="./donate.webp"
                alt="Voluntary Support - Bank Details and UPI 9482094290"
                className="support-donate-img"
              />
            </div>

            <div className="support-actions-row">
              <button
                type="button"
                className={`support-copy-btn upi-btn ${copiedField === "upi" ? "copied" : ""}`}
                onClick={() => handleCopy(UPI_NUMBER, "upi")}
                title={`Copy UPI Number: ${UPI_NUMBER}`}
              >
                {copiedField === "upi" ? (
                  <>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>{content.copiedText}</span>
                  </>
                ) : (
                  <>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    <span>{content.copyUpiText}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                className={`support-copy-btn acc-btn ${copiedField === "acc" ? "copied" : ""}`}
                onClick={() => handleCopy(ACCOUNT_NUMBER, "acc")}
                title={`Copy Account Number: ${ACCOUNT_NUMBER}`}
              >
                {copiedField === "acc" ? (
                  <>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>{content.copiedText}</span>
                  </>
                ) : (
                  <>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    <span>{content.copyAccText}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </article>
      </main>
    </div>
  );
}
