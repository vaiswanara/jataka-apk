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
      "In the Indian way of life, several paths have been prescribed for livelihood, each deeply connected to an individual’s nature and values.",
      <>
        One among them is <strong>&apos;Amrutha Vruthi&apos;</strong> — a way of living where one neither expects, asks, nor compels, accepting only what is offered voluntarily. It is rooted in contentment, trust, and inner fulfillment.
      </>,
      "Although I am not financially affluent, I have dedicated my entire time and life to teaching with the firm resolve that knowledge should never be restricted only to those who can afford it. Since 2009, I have been continuously teaching Astrology to students through Live Classes.",
      "My primary goal is to protect people from being exploited in the name of astrology, while fostering genuine awareness, self-confidence, and courage within them. This is my main vocation and way of life.",
      <>
        To complement this educational endeavor and make learning easier for students, I have created the <strong>e-PATA</strong> and <strong>e-JATAKA</strong> apps as a small supportive tool.
      </>,
      "No fee is fixed or expected here. The sole purpose of this initiative is to share true knowledge, inspire inquiry, and encourage genuine learners.",
      "However, as a householder fulfilling my family responsibilities, your support remains the primary foundation for sustaining this flow of teaching and maintaining these technical platforms uninterruptedly. My livelihood and the continuity of this service depend entirely on the voluntary contributions of learners.",
      "If you find this endeavor meaningful and helpful, you are welcome to contribute voluntarily in whatever way your heart permits.",
      "It is neither a payment nor an obligation — merely a gesture of goodwill to help this lamp of knowledge illuminate many more lives.",
    ],
    conclusion: "There is no expectation — only acceptance with deep gratitude.",
    author: "vaiswanara",
    tagline: "Offered in goodwill • Received with gratitude",
    copyUpiText: "Copy UPI Number",
    copyAccText: "Copy Account No",
    copiedText: "Copied!",
  },
  kn: {
    title: "ಜ್ಞಾನ ಯಜ್ಞದಲ್ಲಿ ಪಾಲ್ಗೊಳ್ಳಿ",
    paragraphs: [
      "ಭಾರತೀಯ ಜೀವನ ಪದ್ಧತಿಯಲ್ಲಿ ಜೀವನೋಪಾಯಕ್ಕಾಗಿ ಅನೇಕ ಮಾರ್ಗಗಳನ್ನು ಸೂಚಿಸಲಾಗಿದೆ. ಪ್ರತಿಯೊಂದು ಮಾರ್ಗವೂ ವ್ಯಕ್ತಿಯ ಸ್ವಭಾವ ಮತ್ತು ಮೌಲ್ಯಗಳೊಂದಿಗೆ ಬೆಸೆದುಕೊಂಡಿರುತ್ತದೆ.",
      <>
        ಅವುಗಳಲ್ಲಿ ಒಂದು <strong>&apos;ಅಮೃತ ವೃತ್ತಿ&apos;</strong> — ಯಾವುದೇ ಆಸೆಯಿಲ್ಲದೆ, ಕೇಳದೆ, ಒತ್ತಾಯಿಸದೆ, ಯಾರಾದರೂ ಸ್ವಯಂಪ್ರೇರಣೆಯಿಂದ ನೀಡಿದರೆ ಮಾತ್ರ ಸ್ವೀಕರಿಸುವ ಜೀವನ ವಿಧಾನ. ಇದು ಸಂತೃಪ್ತಿ, ವಿಶ್ವಾಸ ಮತ್ತು ಆಂತರಿಕ ಪರಿಪೂರ್ಣತೆಯ ಮೇಲೆ ನಿಂತಿರುತ್ತದೆ.
      </>,
      "ಆರ್ಥಿಕವಾಗಿ ನಾನು ದೊಡ್ಡ ಸ್ಥಿತಿವಂತನಲ್ಲದಿದ್ದರೂ, ಜ್ಞಾನವು ಕೇವಲ ಹಣವುಳ್ಳವರಿಗೆ ಮಾತ್ರ ಸೀಮಿತವಾಗಬಾರದೆಂಬ ಸಂಕಲ್ಪದಿಂದ ನನ್ನ ಸಂಪೂರ್ಣ ಸಮಯ ಮತ್ತು ಜೀವನವನ್ನು ಈ ಬೋಧನೆಗೆ ಮುಡಿಪಾಗಿಟ್ಟಿದ್ದೇನೆ. 2009 ರಿಂದ ನಿರಂತರವಾಗಿ ಲೈವ್ ತರಗತಿಗಳ (Live Classes) ಮೂಲಕ ವಿದ್ಯಾರ್ಥಿಗಳಿಗೆ ಜ್ಯೋತಿಷ್ಯ ಶಾಸ್ತ್ರದ ಪಾಠಗಳನ್ನು ಬೋಧಿಸುತ್ತಿದ್ದೇನೆ.",
      "ಜ್ಯೋತಿಷ್ಯ ಶಾಸ್ತ್ರದ ಹೆಸರಿನಲ್ಲಿ ವಂಚನೆಗೆ (exploitation) ಒಳಗಾಗದಂತೆ ಜನರಲ್ಲಿ ನಿಜವಾದ ಅರಿವು ಮೂಡಿಸುವುದು ಮತ್ತು ಆತ್ಮವಿಶ್ವಾಸ, ಧೈರ್ಯವನ್ನು ತುಂಬುವುದೇ ನನ್ನ ಮುಖ್ಯ ಗುರಿಯಾಗಿದೆ. ಇದೇ ನನ್ನ ಪ್ರಧಾನ ವೃತ್ತಿ ಮತ್ತು ಜೀವನ ಮಾರ್ಗ.",
      <>
        ಈ ಬೋಧನಾ ಯಜ್ಞಕ್ಕೆ ಪೂರಕವಾಗಿ, ವಿದ್ಯಾರ್ಥಿಗಳ ಕಲಿಕೆಯನ್ನು ಮತ್ತಷ್ಟು ಸುಲಭಗೊಳಿಸಲು <strong>e-PATA</strong> ಮತ್ತು <strong>e-JATAKA</strong> ಆ್ಯಪ್‌ಗಳನ್ನು ಒಂದು ಸಣ್ಣ ಸಹಾಯಕವಾಗಿ ರೂಪಿಸಿದ್ದೇನೆ.
      </>,
      "ಇಲ್ಲಿ ಯಾವುದೇ ಶುಲ್ಕವನ್ನು (ಫೀಸ್) ನಿಗದಿಪಡಿಸಲಾಗಿಲ್ಲ. ನಿಜವಾದ ಜ್ಞಾನವನ್ನು ಹಂಚುವುದು, ಆಲೋಚನೆಗೆ ಪ್ರೇರೇಪಿಸುವುದು ಮತ್ತು ಕಲಿಕಾರ್ಥಿಗಳನ್ನು ಪ್ರೋತ್ಸಾಹಿಸುವುದು ಮಾತ್ರ ಇದರ ಮುಖ್ಯ ಉದ್ದೇಶವಾಗಿದೆ.",
      "ಆದರೆ, ಒಬ್ಬ ಗೃಹಸ್ಥನಾಗಿ ನನ್ನ ಕುಟುಂಬದ ಜವಾಬ್ದಾರಿಗಳನ್ನು ನಿರ್ವಹಿಸುತ್ತಲೇ, ಈ ಬೋಧನಾ ಪ್ರವಾಹವನ್ನು ಮತ್ತು ತಾಂತ್ರಿಕ ವೇದಿಕೆಗಳ ನಿರ್ವಹಣೆಯನ್ನು ನಿರಂತರವಾಗಿ ಮುಂದುವರಿಸಲು ನಿಮ್ಮ ಆದರವೇ ಮುಖ್ಯ ಆಧಾರವಾಗಿದೆ. ನನ್ನ ಜೀವನ ನಿರ್ವಹಣೆ ಮತ್ತು ಈ ಸೇವೆಯ ಮುಂದುವರಿಕೆ ಕಲಿಕಾರ್ಥಿಗಳ ಸ್ವಯಂಪ್ರೇರಿತ ಸಹಕಾರದ ಮೇಲೆಯೇ ಅವಲಂಬಿತವಾಗಿವೆ.",
      "ಈ ಪ್ರಯತ್ನವು ನಿಮಗೆ ಉಪಯುಕ್ತವಾಗಿದೆ ಎಂದು ನೀವು ಭಾವಿಸಿದರೆ, ನಿಮ್ಮ ಹೃದಯ ಒಪ್ಪುವ ರೀತಿಯಲ್ಲಿ ಸ್ವಯಂಪ್ರೇರಿತವಾಗಿ ಸಹಕರಿಸಬಹುದು.",
      "ಅದು ಪಾವತಿಯಲ್ಲ, ಜವಾಬ್ದಾರಿಯೂ ಅಲ್ಲ — ಈ ಜ್ಞಾನದ ದೀಪವು ಮತ್ತಷ್ಟು ಜನರಿಗೆ ಬೆಳಕು ನೀಡಲು ನೀವು ನೀಡುವ ಆಸರೆ ಮಾತ್ರ.",
    ],
    conclusion: "ಯಾವುದೇ ನಿರೀಕ್ಷೆಯಿಲ್ಲ — ಕೇವಲ ಕೃತಜ್ಞತೆಯಿಂದ ಕೂಡಿದ ಸ್ವೀಕಾರ ಮಾತ್ರ.",
    author: "vaiswanara",
    tagline: "ಸದ್ಭಾವದಿಂದ ನೀಡಲಾಗಿದೆ • ಕೃತಜ್ಞತೆಯಿಂದ ಸ್ವೀಕರಿಸಲಾಗುತ್ತದೆ",
    copyUpiText: "Copy UPI Number",
    copyAccText: "Copy Account No",
    copiedText: "Copied!",
  },
  te: {
    title: "జ్ఞాన యజ్ఞంలో భాగస్వామ్యం",
    paragraphs: [
      "భారతీయ జీవన విధానంలో జీవనోపాధికి అనేక మార్గాలు సూచించబడ్డాయి. ప్రతి మార్గం వ్యక్తి స్వభావం, విలువలతో ముడిపడి ఉంటుంది.",
      <>
        వాటిలో ఒకటి <strong>&apos;అమృత వృత్తి&apos;</strong> — ఎటువంటి ఆశ లేకుండా, అడగకుండా, ఒత్తిడి చేయకుండా, ఎవరైనా స్వచ్ఛందంగా ఇస్తే మాత్రమే స్వీకరించే జీవన విధానం. ఇది సంతృప్తి, విశ్వాసం మరియు అంతరపూర్ణత మీద ఆధారపడి ఉంటుంది.
      </>,
      "ఆర్థికంగా నేను పెద్ద స్థితిమంతుడిని కాకపోయినా, జ్ఞానం కేవలం డబ్బున్న వారికే పరిమితం కాకూడదనే సంకల్పంతో నా పూర్తి సమయాన్ని, జీవనాన్ని ఈ బోధనకే అంకితం చేశాను. 2009 నుండి నిరంతరాయంగా లైవ్ తరగతుల (Live Classes) ద్వారా విద్యార్థులకు జ్యోతిష్య శాస్త్ర పాఠాలు బోధిస్తున్నాను.",
      "జ్యోతిషశాస్త్రం పేరుతో వంచనకు (exploitation) గురికాకుండా వారిలో నిజమైన అవగాహన పెంచడం మరియు ఆత్మవిశ్వాసాన్ని, ధైర్యాన్ని నింపడమే నా ప్రధాన లక్ష్యం. ఇదే నా ప్రధాన వృత్తి మరియు జీవన మార్గం.",
      <>
        ఈ బోధనా యజ్ఞానికి తోడ్పాటుగా, విద్యార్థుల అభ్యాసాన్ని మరింత సులభతరం చేయడానికి <strong>e-PATA</strong> మరియు <strong>e-JATAKA</strong> యాప్‌లను ఒక చిన్న సహాయకారిగా రూపొందించాను.
      </>,
      "ఇక్కడ ఎటువంటి రుసుము (ఫీజు) నిర్ణయించబడలేదు. నిజమైన జ్ఞానాన్ని పంచడం, ఆలోచనను ప్రేరేపించడం మరియు అభ్యాసకులను ప్రోత్సహించడం మాత్రమే దీని ప్రధాన ఉద్దేశ్యం.",
      "అయితే, ఒక గృహస్థుడిగా నా కుటుంబ బాధ్యతలను నిర్వర్తిస్తూనే, ఈ బోధనా ప్రవాహాన్ని మరియు సాంకేతిక వేదికల నిర్వహణను నిరంతరాయంగా కొనసాగించడానికి మీ ఆదరణే ప్రధాన ఆధారం. నా జీవన గమనం, ఈ సేవా కొనసాగింపు అభ్యాసకుల స్వచ్ఛంద సహకారం మీదే ఆధారపడి ఉన్నాయి.",
      "ఈ ప్రయత్నం మీకు ఉపయుక్తమైందని మీరు భావిస్తే, మీ హృదయం అనుమతించిన విధంగా స్వచ్ఛందంగా సహకరించవచ్చు.",
      "అది చెల్లింపు కాదు, బాధ్యత అంతకన్నా కాదు — ఈ జ్ఞాన దీపం మరింత మందికి వెలుగునివ్వడానికి మీరు అందించే ఆసరా మాత్రమే.",
    ],
    conclusion: "ఎటువంటి నిరీక్షణ లేదు — కేవలం కృతజ్ఞతతో కూడిన స్వీకారం మాత్రమే.",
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
    } catch { }
    return "en";
  });

  const [copiedField, setCopiedField] = useState<"upi" | "acc" | null>(null);

  const handleLanguageChange = (newLang: SupportLanguage) => {
    setLang(newLang);
    try {
      localStorage.setItem("ejataka-support-lang", newLang);
    } catch { }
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
              🙏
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
