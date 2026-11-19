import { useState, type ReactNode } from "react";
import "../styles/aboutMe.css";

interface AboutMePageProps {
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSidebar?: () => void;
}

type LanguageKey = "en" | "kn" | "te";

interface AboutMeContent {
  headerTitle: string;
  authorName: string;
  authorRole: string;
  intro: ReactNode;
  missionTitle: string;
  missionIntro: string;
  missionBullets: string[];
  offerTitle: string;
  offerCard1: {
    badge: string;
    title: string;
    bullets: ReactNode[];
  };
  offerCard2: {
    badge: string;
    title: string;
    bullets: ReactNode[];
  };
  beliefsTitle: string;
  beliefsText: ReactNode;
  charityTitle: string;
  charityText: ReactNode;
  conclusionP1: ReactNode;
  conclusionP2: string;
  signatureGreeting: string;
  signatureName: string;
  signatureRole: string;
}

const ABOUT_ME_DATA: Record<LanguageKey, AboutMeContent> = {
  en: {
    headerTitle: "About Me",
    authorName: "Srikanth Dharmavaram (Vaiswanara)",
    authorRole: "Seeker • Teacher • Student of the Mind",
    intro: (
      <>
        Namaste! I am <strong>Srikanth Dharmavaram (Vaiswanara)</strong>, a humble student of Vedic
        knowledge dedicated to sharing the timeless wisdom of Vedic Astrology and its connection
        with the human mind. My approach integrates insights from ancient scriptures such as the{" "}
        <em>Bhagavad Gita</em>, <em>Upanishads</em>, and <em>Puranas</em> with practical psychological
        understanding to help individuals understand themselves and life more deeply.
      </>
    ),
    missionTitle: "My Mission",
    missionIntro:
      "I believe that true knowledge should be shared freely and without barriers. The purpose of this initiative is not merely to predict events, but to help individuals:",
    missionBullets: [
      "Understand the deeper nature of the mind and human experience.",
      "Develop clarity, self-restraint, resilience, contentment, and inner balance.",
      "Reduce inner conflict and approach life with greater awareness and responsibility.",
      "Apply Vedic wisdom meaningfully in modern life.",
    ],
    offerTitle: "What I Offer",
    offerCard1: {
      badge: "📅 Every Sunday • 7:30 AM IST",
      title: "Vedic Astrology Classes",
      bullets: [
        <>
          Conducted every Sunday at 7:30 AM IST via <strong>Google Meet</strong>.
        </>,
        <>
          A structured course covering <strong>100+ topics</strong>, available freely through YouTube sessions.
        </>,
        "Practical lessons designed to help students approach astrology with clarity, discrimination, and responsibility.",
        "Guidance focused not only on astrology, but also on understanding life and the mind through dharmic principles.",
      ],
    },
    offerCard2: {
      badge: "📅 Every Saturday • 7:30 AM IST",
      title: "Psychology Relevant to Astrology",
      bullets: [
        <>
          Conducted every Saturday at 7:30 AM IST via <strong>Google Meet</strong>.
        </>,
        "Integrates teachings from the Bhagavad Gita, Upanishads, and Puranas with psychological understanding.",
        "Focuses on strengthening the mind, improving self-restraint, developing confidence, and cultivating peace in daily life.",
      ],
    },
    beliefsTitle: "My Beliefs",
    beliefsText: (
      <>
        I encourage students to focus on the understanding and transformation gained through
        learning.{" "}
        <strong>
          There is no need to subscribe, like, or promote my videos or pages.
        </strong>{" "}
        The greatest satisfaction for me is when students sincerely apply what they learn in their
        own lives and share that wisdom naturally with others.
      </>
    ),
    charityTitle: "A Charitable Initiative",
    charityText:
      "All classes and learning materials are offered completely free of charge. Those who feel benefited may support this initiative voluntarily. Such support helps sustain these free programs and basic necessities required to continue this work.",
    conclusionP1: (
      <>
        <strong>Join Me on This Journey:</strong> Whether you wish to explore the depth of Vedic
        Astrology, understand the workings of the mind, or cultivate greater clarity and peace in
        life, I warmly welcome you to join this journey of learning and self-inquiry.
      </>
    ),
    conclusionP2:
      "Together, let us strive to live with greater awareness, balance, responsibility, and inner harmony in today's complex world.",
    signatureGreeting: "With Gratitude,",
    signatureName: "Srikanth Dharmavaram (Vaiswanara)",
    signatureRole: "Seeker • Teacher • Student of the Mind",
  },
  kn: {
    headerTitle: "ನನ್ನ ಬಗ್ಗೆ",
    authorName: "ಶ್ರೀಕಾಂತ್ ಧರ್ಮವರಂ (ವೈಶ್ವಾನರ)",
    authorRole: "ರಾಗಾಸಕ್ತ • ಗುರು • ಮನಸ್ಸಿನ ವಿದ್ಯಾರ್ಥಿ",
    intro: (
      <>
        ನಮಸ್ಕಾರ! ನಾನು <strong>ಶ್ರೀಕಾಂತ್ ಧರ್ಮವರಂ (ವೈಶ್ವಾನರ)</strong>. ವೇದಜ್ಞಾನವನ್ನು ವಿನಮ್ರವಾಗಿ ಅಧ್ಯಯನ
        ಮಾಡುತ್ತಿರುವ ವಿದ್ಯಾರ್ಥಿಯಾಗಿದ್ದು, ವೇದ ಜ್ಯೋತಿಷ್ಯ ಮತ್ತು ಮಾನವ ಮನಸ್ಸಿನ ನಡುವಿನ ಆಳವಾದ ಸಂಬಂಧವನ್ನು
        ಹಂಚಿಕೊಳ್ಳಲು ಪ್ರಯತ್ನಿಸುತ್ತಿದ್ದೇನೆ. ಭಗವದ್ಗೀತೆ, ಉಪನಿಷತ್ತುಗಳು ಮತ್ತು ಪುರಾಣಗಳಂತಹ ಭಾರತೀಯ ಆಧ್ಯಾತ್ಮಿಕ
        ಗ್ರಂಥಗಳ ಬೋಧನೆಗಳನ್ನು ಮನೋವಿಜ್ಞಾನಾತ್ಮಕ ಅರಿವಿನೊಂದಿಗೆ ಸಂಯೋಜಿಸಿ, ವ್ಯಕ್ತಿಗಳು ತಮ್ಮನ್ನು ತಾವು ಮತ್ತು
        ಜೀವನವನ್ನು ಇನ್ನಷ್ಟು ಆಳವಾಗಿ ಅರಿತುಕೊಳ್ಳಲು ಸಹಾಯ ಮಾಡುವುದೇ ನನ್ನ ಉದ್ದೇಶ.
      </>
    ),
    missionTitle: "ನನ್ನ ಧ್ವೆಯ",
    missionIntro:
      "ನಿಜವಾದ ಜ್ಞಾನ ಎಲ್ಲರಿಗೂ ಮುಕ್ತವಾಗಿ ಮತ್ತು ಯಾವುದೇ ಅಡೆತಡೆಗಳಿಲ್ಲದೆ ಲಭ್ಯವಾಗಬೇಕು ಎಂದು ನಾನು ನಂಬುತ್ತೇನೆ. ಈ ಕಾರ್ಯದ ಉದ್ದೇಶ ಕೇವಲ ಭವಿಷ್ಯವನ್ನು ಹೇಳುವುದು ಮಾತ್ರವಲ್ಲ; ವ್ಯಕ್ತಿಗಳು:",
    missionBullets: [
      "ಮನಸ್ಸಿನ ಮತ್ತು ಜೀವನದ ಸ್ವಭಾವವನ್ನು ಆಳವಾಗಿ ಅರಿತುಕೊಳ್ಳಲು,",
      "ಆತ್ಮನಿಗ್ರಹ, ಧೈರ್ಯ, ಸಮತೋಲನ ಮತ್ತು ಸಂತೃಪ್ತಿಯನ್ನು ಅಭಿವೃದ್ಧಿಪಡಿಸಲು,",
      "ಆಂತರಿಕ ಸಂಘರ್ಷವನ್ನು ಕಡಿಮೆ ಮಾಡಿ ಸ್ವಸ್ಥತೆ ಮತ್ತು ಜವಾಬ್ದಾರಿಯುತ ಜೀವನ ನಡೆಸಲು,",
      "ಆಧುನಿಕ ಜೀವನದಲ್ಲಿ ವೇದಜ್ಞಾನವನ್ನು ಅರ್ಥಪೂರ್ಣವಾಗಿ ಅನ್ವಯಿಸಿಕೊಳ್ಳಲು ಸಹಾಯ ಮಾಡುವುದು.",
    ],
    offerTitle: "ನಾನು ನೀಡುವ ಸೇವೆಗಳು",
    offerCard1: {
      badge: "📅 ಪ್ರತಿ ಭಾನುವಾರ • ಬೆಳಿಗ್ಗೆ 7:30 IST",
      title: "ವೇದ ಜ್ಯೋತಿಷ್ಯ ತರಗತಿಗಳು",
      bullets: [
        <>
          ಪ್ರತಿ ಭಾನುವಾರ ಬೆಳಿಗ್ಗೆ 7:30 ISTಕ್ಕೆ <strong>Google Meet</strong> ಮೂಲಕ ನಡೆಯುತ್ತದೆ.
        </>,
        <>
          <strong>100ಕ್ಕೂ ಹೆಚ್ಚು ವಿಷಯಗಳನ್ನು</strong> ಒಳಗೊಂಡ ಸಂರಚಿತ ಕೋರ್ಸ್ — ಉಚಿತ YouTube sessions ರೂಪದಲ್ಲಿ ಲಭ್ಯ.
        </>,
        "ಜ್ಯೋತಿಷ್ಯವನ್ನು ಸ್ಪಷ್ಟತೆ, ವಿವೇಕ ಮತ್ತು ಜವಾಬ್ದಾರಿಯುತ ದೃಷ್ಟಿಯಿಂದ ಅಧ್ಯಯನ ಮಾಡಲು ಪ್ರಾಯೋಗಿಕ ಮಾರ್ಗದರ್ಶನ.",
        "ಕೇವಲ ಜ್ಯೋತಿಷ್ಯವಷ್ಟೇ ಅಲ್ಲ, ಧಾರ್ಮಿಕ ದೃಷ್ಟಿಯಿಂದ ಜೀವನ ಮತ್ತು ಮನಸ್ಸನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳುವ ಪ್ರಯತ್ನ.",
      ],
    },
    offerCard2: {
      badge: "📅 ಪ್ರತಿ ಶನಿವಾರ • ಬೆಳಿಗ್ಗೆ 7:30 IST",
      title: "ಜ್ಯೋತಿಷ್ಯಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಮನೋವಿಜ್ಞಾನ",
      bullets: [
        <>
          ಪ್ರತಿ ಶನಿವಾರ ಬೆಳಿಗ್ಗೆ 7:30 ISTಕ್ಕೆ <strong>Google Meet</strong> ಮೂಲಕ ನಡೆಯುತ್ತದೆ.
        </>,
        "ಭಗವದ್ಗೀತೆ, ಉಪನಿಷತ್ತುಗಳು ಮತ್ತು ಪುರಾಣಗಳ ಬೋಧನೆಗಳನ್ನು ಮನೋವಿಜ್ಞಾನಾತ್ಮಕ ಅರಿವಿನೊಂದಿಗೆ ಸಂಯೋಜಿಸುತ್ತದೆ.",
        "ಮನಸ್ಸಿನ ದೃಢತೆ, ಆತ್ಮನಿಗ್ರಹ, ಆತ್ಮವಿಶ್ವಾಸ ಮತ್ತು ಶಾಂತ ಜೀವನದ ಮೇಲಿನ ಗಮನ.",
      ],
    },
    beliefsTitle: "ನನ್ನ ನಂಬಿಕೆ",
    beliefsText:
      "ವಿದ್ಯಾರ್ಥಿಗಳು ನನ್ನ videos ಅಥವಾ pagesಗಳನ್ನು ಪ್ರಚಾರ ಮಾಡುವುದಕ್ಕಿಂತ, ಅವರು ಕಲಿತ ಜ್ಞಾನವನ್ನು ತಮ್ಮ ಜೀವನದಲ್ಲಿ ಪ್ರಾಮಾಣಿಕವಾಗಿ ಅನುಸರಿಸುವುದು ನನಗೆ ಹೆಚ್ಚಿನ ಸಂತೋಷ ನೀಡುತ್ತದೆ. ಅವರು ಪಡೆದ ಜ್ಞಾನವನ್ನು ಸಹಜವಾಗಿ ಇತರರೊಂದಿಗೆ ಹಂಚಿಕೊಳ್ಳುವ ಮೂಲಕ ಜ್ಞಾನವು ವಿಸ್ತರಿಸಬೇಕು ಎಂದು ನಾನು ಅಪೇಕ್ಷಿಸುತ್ತೇನೆ.",
    charityTitle: "ಸೇವಾ ಕಾರ್ಯ",
    charityText:
      "ನನ್ನ ಎಲ್ಲಾ ತರಗತಿಗಳು ಮತ್ತು ಅಧ್ಯಯನ ಸಾಮಗ್ರಿಗಳು ಸಂಪೂರ್ಣ ಉಚಿತವಾಗಿವೆ. ಈ ಕಾರ್ಯದಿಂದ ಉಪಯೋಗ ಪಡೆದವರು ಸ್ವಯಂಪ್ರೇರಿತರಾಗಿ ಸಹಾಯ ಮಾಡಬಹುದು. ಆ ಸಹಾಯ ಈ ಉಚಿತ ಕಾರ್ಯಕ್ರಮಗಳನ್ನು ಮತ್ತು ಅವುಗಳ ನಿರಂತರತೆಗೆ ಅಗತ್ಯವಾದ ಮೂಲಭೂತ ಅಗತ್ಯಗಳನ್ನು ನಿರ್ವಹಿಸಲು ಉಪಯೋಗವಾಗುತ್ತದೆ.",
    conclusionP1: (
      <>
        <strong>ಈ ಪ್ರಯಾಣದಲ್ಲಿ ನನ್ನೊಂದಿಗೆ ಸೇರಿ:</strong> ನೀವು ವೇದ ಜ್ಯೋತಿಷ್ಯದ ಆಳವನ್ನು ಅನ್ವೇಷಿಸಲು ಬಯಸುತ್ತೀರಾ,
        ಮನಸ್ಸಿನ ಸ್ವಭಾವವನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಲು ಬಯಸುತ್ತೀರಾ, ಅಥವಾ ಜೀವನದಲ್ಲಿ ಇನ್ನಷ್ಟು ಸ್ಪಷ್ಟತೆ ಮತ್ತು ಶಾಂತಿಯನ್ನು
        ಬೆಳೆಸಿಕೊಳ್ಳಲು ಬಯಸುತ್ತೀರಾ — ಈ ಆತ್ಮಪರಿಶೀಲನೆ ಮತ್ತು ಅಧ್ಯಯನದ ಪ್ರಯಾಣಕ್ಕೆ ನಿಮಗೆ ಹಾರ್ದಿಕ ಸ್ವಾಗತ.
      </>
    ),
    conclusionP2:
      "ನಾವು ಒಟ್ಟಾಗಿ ಇನ್ನಷ್ಟು ಜಾಗೃತಿ, ಸಮತೋಲನ, ಜವಾಬ್ದಾರಿ ಮತ್ತು ಆಂತರಿಕ ಶಾಂತಿಯೊಂದಿಗೆ ಬದುಕಲು ಪ್ರಯತ್ನಿಸೋಣ.",
    signatureGreeting: "ಕೃತಜ್ಞತೆಯೊಂದಿಗೆ,",
    signatureName: "ಶ್ರೀಕಾಂತ್ ಧರ್ಮವರಂ (ವೈಶ್ವಾನರ)",
    signatureRole: "ಅಭ್ಯಾಸಕ • ಗುರು • ಮನಸ್ಸಿನ ವಿದ್ಯಾರ್ಥಿ",
  },
  te: {
    headerTitle: "నా గురించి",
    authorName: "శ్రీకాంత్ ధర్మవరం (వైశ్వానర)",
    authorRole: "అన్వేషకుడు • ఉపాధ్యాయుడు • మనస్సు యొక్క విద్యార్థి",
    intro: (
      <>
        నమస్తే! నేను <strong>శ్రీకాంత్ ధర్మవరం (వైశ్వానర)</strong>. వేద జ్ఞానాన్ని వినమ్రంగా అధ్యయనం
        చేస్తూ, వేద జ్యోతిష్యం మరియు మనస్సు మధ్య ఉన్న లోతైన సంబంధాన్ని పంచుకోవడానికి ప్రయత్నిస్తున్న
        ఒక సాధారణ విద్యార్థిని. భగవద్గీత, ఉపనిషత్తులు, పురాణాలు వంటి భారతీయ ఆధ్యాత్మిక గ్రంథాల
        బోధనలను మనోవిజ్ఞాన అవగాహనతో అనుసంధానిస్తూ, మనిషి తనను తాను మరియు జీవితాన్ని మరింత లోతుగా
        అర్థం చేసుకోవడానికి సహాయపడటం నా ప్రయత్నం.
      </>
    ),
    missionTitle: "నా లక్ష్యం",
    missionIntro:
      "నిజమైన జ్ఞానం ఎలాంటి అడ్డంకులు లేకుండా అందరికీ అందుబాటులో ఉండాలని నేను విశ్వసిస్తాను. ఈ కార్యక్రమం యొక్క ఉద్దేశ్యం కేవలం భవిష్యత్తును చెప్పడం మాత్రమే కాదు; వ్యక్తులు:",
    missionBullets: [
      "మనస్సు మరియు జీవిత స్వభావాన్ని లోతుగా అర్థం చేసుకోవడం,",
      "ఆత్మనిగ్రహం, ధైర్యం, స్థిరత్వం మరియు సంతృప్తిని అభివృద్ధి చేసుకోవడం,",
      "అంతర్గతభావాల్ని తగ్గించి, స్పష్టత మరియు బాధ్యతతో జీవించడం,",
      "ఆధునిక జీవితంలో వేద జ్ఞానాన్ని సార్థకంగా అన్వయించుకోవడం.",
    ],
    offerTitle: "నేను అందించేది",
    offerCard1: {
      badge: "📅 ప్రతి ఆదివారం • ఉదయం 7:30 IST",
      title: "వేద జ్యోతిష్య తరగతులు",
      bullets: [
        <>
          ప్రతి ఆదివారం ఉదయం 7:30 IST కి <strong>Google Meet</strong> ద్వారా నిర్వహించబడతాయి.
        </>,
        <>
          <strong>100కు పైగా అంశాలతో</strong> కూడిన నిర్దిష్ట కోర్సు — ఉచిత YouTube sessions రూపంలో అందుబాటులో ఉంటుంది.
        </>,
        "జ్యోతిష్యాన్ని స్పష్టత, వివేకం మరియు బాధ్యతతో అధ్యయనం చేయడానికి ప్రాయోగిక మార్గదర్శనం.",
        "కేవలం జ్యోతిష్యం మాత్రమే కాకుండా, ధార్మిక దృష్టితో జీవితం మరియు మనస్సును అర్థం చేసుకునే ప్రయత్నం.",
      ],
    },
    offerCard2: {
      badge: "📅 ప్రతి శనివారం • ఉదయం 7:30 IST",
      title: "జ్యోతిష్యానికి సంబంధించిన మనోవిజ్ఞాన శిక్షణ",
      bullets: [
        <>
          ప్రతి శనివారం ఉదయం 7:30 IST కి <strong>Google Meet</strong> ద్వారా నిర్వహించబడుతుంది.
        </>,
        "భగవద్గీత, ఉపనిషత్తులు మరియు పురాణాల బోధనలను మనోవిజ్ఞాన అవగాహనతో అనుసంధానిస్తుంది.",
        "మనస్సు దృఢత్వం, ఆత్మనిగ్రహం, విశ్వాసం మరియు మానసిక ప్రశాంతత పెంపుపై దృష్టి పెడుతుంది.",
      ],
    },
    beliefsTitle: "నా నమ్మకం",
    beliefsText:
      "విద్యార్థులు నా videos లేదా pages ని ప్రచారం చేయడం కంటే, నేర్చుకున్న విషయాలను తమ జీవితంలో నిజాయితీగా ఆచరించడం నాకు ఎక్కువ ఆనందాన్ని ఇస్తుంది. వారు పొందిన జ్ఞానాన్ని సహజంగా ఇతరులతో పంచుకోవడం ద్వారా జ్ఞానం విస్తరించాలని నేను ఆశిస్తాను.",
    charityTitle: "సేవా కార్యక్రమం",
    charityText:
      "నా తరగతులు మరియు అధ్యయన సామగ్రి పూర్తిగా ఉచితంగా అందించబడుతున్నాయి. ఈ కార్యక్రమం ద్వారా ఉపయోగం పొందిన వారు స్వచ్ఛందంగా సహాయం చేయవచ్చు. ఆ సహాయం ఈ ఉచిత కార్యక్రమాలను మరియు వాటి నిర్వహణకు అవసరమైన ప్రాథమిక అవసరాలను కొనసాగించడానికి ఉపయోగపడుతుంది.",
    conclusionP1: (
      <>
        <strong>ఈ ప్రయాణంలో నాతో చేరండి:</strong> మీరు వేద జ్యోతిష్యాన్ని లోతుగా అధ్యయనం చేయాలనుకుంటున్నారా,
        మనస్సు స్వభావాన్ని అర్థం చేసుకోవాలనుకుంటున్నారా, లేక జీవితంలో మరింత స్పష్టత మరియు ప్రశాంతత
        కోరుకుంటున్నారా — ఈ ఆత్మపరిశీలన మరియు అధ్యయన ప్రయాణంలో మీకు స్వాగతం.
      </>
    ),
    conclusionP2:
      "మనమందరం కలిసి మరింత అవగాహన, సమతుల్యత, బాధ్యత మరియు అంతరశాంతితో జీవించడానికి ప్రయత్నిద్దాం.",
    signatureGreeting: "కృతజ్ఞతలతో,",
    signatureName: "శ్రీకాంత్ ధర్మవరం (వైశ్వానర)",
    signatureRole: "అన్వేషకుడు • ఉపాధ్యాయుడు • మనస్సు యొక్క విద్యార్థి",
  },
};

export default function AboutMePage({
  theme = "light",
  onOpenSidebar,
}: AboutMePageProps) {
  const [lang, setLang] = useState<LanguageKey>(() => {
    try {
      const saved = localStorage.getItem("ejataka-support-lang");
      if (saved === "en" || saved === "kn" || saved === "te") return saved;
    } catch {}
    return "en";
  });

  const handleLanguageChange = (newLang: LanguageKey) => {
    setLang(newLang);
    try {
      localStorage.setItem("ejataka-support-lang", newLang);
    } catch {}
  };

  const data = ABOUT_ME_DATA[lang];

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
            <p className="brand-subtitle">Offline Jyotisha App • About Me</p>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="about-page-main">
        {/* Language Selector above the Card */}
        <div className="about-top-bar">
          <div className="about-lang-selector" role="tablist" aria-label="Select Language">
            <button
              type="button"
              role="tab"
              aria-selected={lang === "en"}
              className={`about-lang-btn ${lang === "en" ? "active" : ""}`}
              onClick={() => handleLanguageChange("en")}
            >
              English
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={lang === "kn"}
              className={`about-lang-btn ${lang === "kn" ? "active" : ""}`}
              onClick={() => handleLanguageChange("kn")}
            >
              ಕನ್ನಡ
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={lang === "te"}
              className={`about-lang-btn ${lang === "te" ? "active" : ""}`}
              onClick={() => handleLanguageChange("te")}
            >
              తెలుగు
            </button>
          </div>
        </div>

        {/* Main Card */}
        <article className="about-card" aria-label="About Me Card">
          {/* Profile Header */}
          <div className="about-profile-header">
            <div className="about-avatar-bubble" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>
            <h2 className="about-header-title">{data.headerTitle}</h2>
            <div className="about-header-author">{data.authorName}</div>
            <div className="about-header-role">{data.authorRole}</div>
          </div>

          {/* Intro Text */}
          <div className="about-intro-text">{data.intro}</div>

          {/* 1. Mission Section */}
          <section className="about-section-card" aria-labelledby="mission-title">
            <h3 id="mission-title" className="about-section-header">
              <span className="section-icon" aria-hidden="true">🎯</span>
              <span>{data.missionTitle}</span>
            </h3>
            <div className="about-section-body">
              <p style={{ margin: 0 }}>{data.missionIntro}</p>
              <ul className="about-bullet-list">
                {data.missionBullets.map((bullet, idx) => (
                  <li key={idx}>{bullet}</li>
                ))}
              </ul>
            </div>
          </section>

          {/* 2. What I Offer Section */}
          <div className="about-offer-title">
            <span aria-hidden="true">✨</span>
            <span>{data.offerTitle}</span>
          </div>

          <div className="about-offer-grid">
            {/* Offer Card 1: Vedic Astrology Classes */}
            <div className="about-offer-card">
              <span className="about-offer-badge badge-blue">{data.offerCard1.badge}</span>
              <h4 className="about-offer-heading heading-blue">
                <span aria-hidden="true">🎓</span>
                <span>{data.offerCard1.title}</span>
              </h4>
              <ul className="about-offer-list">
                {data.offerCard1.bullets.map((b, idx) => (
                  <li key={idx}>{b}</li>
                ))}
              </ul>
            </div>

            {/* Offer Card 2: Psychology */}
            <div className="about-offer-card">
              <span className="about-offer-badge badge-green">{data.offerCard2.badge}</span>
              <h4 className="about-offer-heading heading-green">
                <span aria-hidden="true">🧠</span>
                <span>{data.offerCard2.title}</span>
              </h4>
              <ul className="about-offer-list">
                {data.offerCard2.bullets.map((b, idx) => (
                  <li key={idx}>{b}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* 3. My Beliefs Section */}
          <section className="about-section-card" aria-labelledby="beliefs-title">
            <h3 id="beliefs-title" className="about-section-header">
              <span className="section-icon" aria-hidden="true">⭐</span>
              <span>{data.beliefsTitle}</span>
            </h3>
            <div className="about-section-body">
              <p style={{ margin: 0 }}>{data.beliefsText}</p>
            </div>
          </section>

          {/* 4. A Charitable Initiative Section */}
          <section className="about-section-card" aria-labelledby="charity-title">
            <h3 id="charity-title" className="about-section-header">
              <span className="section-icon" aria-hidden="true" style={{ color: "#e11d48" }}>🤍</span>
              <span>{data.charityTitle}</span>
            </h3>
            <div className="about-section-body">
              <p style={{ margin: 0 }}>{data.charityText}</p>
            </div>
          </section>

          {/* Conclusion Text */}
          <div className="about-conclusion-block">
            <p style={{ margin: 0 }}>{data.conclusionP1}</p>
            <p style={{ margin: 0 }}>{data.conclusionP2}</p>
          </div>

          {/* Signature & Dedication */}
          <div className="about-signature-section">
            <div className="about-namaste-icon" aria-hidden="true">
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
                  d="M15 4.5C14.4 4.5 14 4.9 14 5.5V13C14 13.6 14.4 14 15 14C15.6 14 16 13.6 16 13V5.5C16 5 15.6 4.5 15 4.5Z"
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
            <div className="about-signature-greeting">{data.signatureGreeting}</div>
            <div className="about-signature-name">{data.signatureName}</div>
            <div className="about-signature-sub">{data.signatureRole}</div>
          </div>
        </article>
      </main>
    </div>
  );
}
