export const HELP_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "kn", label: "Kannada" },
  { code: "te", label: "Telugu" },
] as const;

export type HelpLanguage = (typeof HELP_LANGUAGES)[number]["code"];

export const HELP_FEATURES = {
  periods: "Matching Periods",
  filters: "Filter comparison",
  timeline: "Timeline",
  compare: "Compare D1 charts",
  link: "Copy search link",
};

interface HelpCopy {
  title: string;
  close: string;
  languages: string;
  intro: string;
  searchTitle: string;
  steps: string[];
  resultsTitle: string;
  results: Record<keyof typeof HELP_FEATURES, { label: string; description: string }>;
  exerciseTitle: string;
  exerciseExample: string;
  exercise: string[];
}

export const RESEARCH_HELP_COPY: Record<HelpLanguage, HelpCopy> = {
  en: {
    title: "Planet Placement Finder Guide",
    close: "Close",
    languages: "Help language",
    intro: "Find the times within a date range when your planetary placements, Lagna or Janma Nakshatra match.",
    searchTitle: "How do I search?",
    steps: [
      "Set the start date, end date and place. Both dates are included. The place determines Lagna and local times. The ayanamsha appears below the fields.",
      "Select a planet or Lagna above the D1 chart, then select its Rashi on the chart. Setting Lagna shows house numbers. To remove a condition, select that planet or Lagna and choose Clear placement.",
      "You can also choose a Janma Nakshatra and Pada. Any Pada includes all four Padas. If you also set the Moon’s Rashi on the chart, it must overlap the selected Nakshatra or Pada.",
      "Select Find matching times. To explore a ready-made search, select Try example.",
    ],
    resultsTitle: "How do I read the results?",
    results: {
      periods: { label: "Matching Periods", description: "Each row gives the start, end and duration for a period when all conditions match. View chart shows a sample D1 chart at the midpoint, along with the Janma Nakshatra and Pada at that time." },
      filters: { label: "Filter comparison", description: "Each row adds a condition to the previous row. Read the count and the total time together. Adding Lagna can split a long period into smaller ones, so the count may rise while total matching time falls." },
      timeline: { label: "Timeline", description: "Colored bands show when matches occur. When you open a sample chart, its band is highlighted. If there is a previous match, you can also see the gap since it ended." },
      compare: { label: "Compare D1 charts", description: "Choose Compare on two results and open View comparison. The charts and table show which placements stay in the same Rashi and which move." },
      link: { label: "Copy search link", description: "The link carries the dates, place, ayanamsha, placements, Nakshatra and Pada. Open it and select Find matching times to rerun the same search." },
    },
    exerciseTitle: "Student exercise",
    exerciseExample: "Krittika → Krittika Pada 1 → Krittika Pada 1 + Mesha Lagna",
    exercise: [
      "Keep the date range and place fixed. Before searching, predict how each added condition will affect the period count and total time. Check your prediction in the filter comparison.",
      "If two or more results appear, compare two charts. Find the conditions that both charts meet and note which unselected planets changed Rashi.",
      "Record the calculated placements and your astrological interpretation separately.",
    ],
  },
  kn: {
    title: "ಗ್ರಹಸ್ಥಿತಿ ಸಂಶೋಧನಾ ಮಾರ್ಗದರ್ಶಿ",
    close: "ಮುಚ್ಚಿ",
    languages: "ಸಹಾಯದ ಭಾಷೆ",
    intro: "ಆಯ್ದ ದಿನಾಂಕಗಳ ನಡುವೆ ನೀವು ನಿಗದಿಪಡಿಸಿದ ಗ್ರಹಸ್ಥಿತಿಗಳು, ಲಗ್ನ ಅಥವಾ ಜನ್ಮ ನಕ್ಷತ್ರ ಯಾವ ಸಮಯದಲ್ಲಿ ಹೊಂದುತ್ತವೆ ಎಂಬುದನ್ನು ಈ ಸಾಧನ ತೋರಿಸುತ್ತದೆ.",
    searchTitle: "ಹುಡುಕುವುದು ಹೇಗೆ?",
    steps: [
      "ಆರಂಭದ ದಿನಾಂಕ, ಕೊನೆಯ ದಿನಾಂಕ ಮತ್ತು ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಎರಡೂ ದಿನಾಂಕಗಳು ಹುಡುಕಾಟದಲ್ಲಿ ಸೇರುತ್ತವೆ. ಲಗ್ನ ಮತ್ತು ಸ್ಥಳೀಯ ಸಮಯವನ್ನು ಸ್ಥಳದ ಆಧಾರದಲ್ಲಿ ಲೆಕ್ಕಿಸುತ್ತಾರೆ. ಬಳಸುವ ಅಯನಾಂಶವು ಆಯ್ಕೆಗಳ ಕೆಳಗೆ ಕಾಣುತ್ತದೆ.",
      "ಡಿ೧ ಕುಂಡಲಿಯ ಮೇಲೆ ಗ್ರಹ ಅಥವಾ ಲಗ್ನವನ್ನು ಆಯ್ಕೆಮಾಡಿ. ನಂತರ ಕುಂಡಲಿಯಲ್ಲಿ ಬೇಕಾದ ರಾಶಿಯನ್ನು ಒತ್ತಿ. ಲಗ್ನವನ್ನು ನಿಗದಿಪಡಿಸಿದಾಗ ಭಾವ ಸಂಖ್ಯೆಗಳು ಕಾಣುತ್ತವೆ. ಒಂದು ಷರತ್ತನ್ನು ತೆಗೆದುಹಾಕಲು ಆ ಗ್ರಹ ಅಥವಾ ಲಗ್ನವನ್ನು ಆಯ್ಕೆಮಾಡಿ, Clear placement ಒತ್ತಿ.",
      "ಬೇಕಿದ್ದರೆ ಜನ್ಮ ನಕ್ಷತ್ರ ಮತ್ತು ಪಾದವನ್ನು ಆಯ್ಕೆಮಾಡಿ. Any Pada ಎಂದರೆ ನಾಲ್ಕೂ ಪಾದಗಳು ಸೇರಿವೆ. ಕುಂಡಲಿಯಲ್ಲಿ ಚಂದ್ರನ ರಾಶಿಯನ್ನೂ ಆಯ್ಕೆಮಾಡಿದ್ದರೆ, ಅದು ಆಯ್ದ ನಕ್ಷತ್ರ ಅಥವಾ ಪಾದಕ್ಕೆ ಹೊಂದಬೇಕು.",
      "Find matching times ಒತ್ತಿ. ಸಿದ್ಧ ಉದಾಹರಣೆಯನ್ನು ನೋಡಲು Try example ಒತ್ತಿ.",
    ],
    resultsTitle: "ಫಲಿತಾಂಶಗಳನ್ನು ಓದುವುದು ಹೇಗೆ?",
    results: {
      periods: { label: "ಹೊಂದುವ ಕಾಲಾವಧಿಗಳು", description: "ಪ್ರತಿ ಸಾಲಿನಲ್ಲಿ ಎಲ್ಲ ಷರತ್ತುಗಳೂ ಹೊಂದುವ ಆರಂಭದ ಸಮಯ, ಕೊನೆಯ ಸಮಯ ಮತ್ತು ಅವಧಿ ಇರುತ್ತವೆ. View chart ಒತ್ತಿದರೆ ಆ ಕಾಲಾವಧಿಯ ಮಧ್ಯದ ಸಮಯದ ಡಿ೧ ಮಾದರಿ ಕುಂಡಲಿ, ಜನ್ಮ ನಕ್ಷತ್ರ ಮತ್ತು ಪಾದ ಕಾಣುತ್ತವೆ." },
      filters: { label: "ಷರತ್ತುಗಳ ಹೋಲಿಕೆ", description: "ಪ್ರತಿ ಸಾಲು ಹಿಂದಿನ ಸಾಲಿನ ಷರತ್ತುಗಳಿಗೆ ಇನ್ನೊಂದು ಷರತ್ತನ್ನು ಸೇರಿಸುತ್ತದೆ. ಕಾಲಾವಧಿಗಳ ಸಂಖ್ಯೆ ಮತ್ತು ಒಟ್ಟು ಸಮಯ ಎರಡನ್ನೂ ಗಮನಿಸಿ. ಲಗ್ನದ ಷರತ್ತನ್ನು ಸೇರಿಸಿದಾಗ ಒಂದು ದೀರ್ಘ ಅವಧಿ ಚಿಕ್ಕ ಭಾಗಗಳಾಗಿ ಒಡೆಯಬಹುದು. ಆಗ ಅವಧಿಗಳ ಸಂಖ್ಯೆ ಹೆಚ್ಚಿದರೂ ಒಟ್ಟು ಸಮಯ ಕಡಿಮೆಯಾಗಬಹುದು." },
      timeline: { label: "ಕಾಲರೇಖೆ", description: "ಬಣ್ಣದ ಪಟ್ಟಿಗಳು ಹೊಂದುವ ಸಮಯಗಳನ್ನು ತೋರಿಸುತ್ತವೆ. ಮಾದರಿ ಕುಂಡಲಿಯನ್ನು ತೆರೆದಾಗ ಅದರ ಪಟ್ಟಿ ಪ್ರತ್ಯೇಕವಾಗಿ ಕಾಣುತ್ತದೆ. ಹಿಂದಿನ ಫಲಿತಾಂಶವಿದ್ದರೆ ಅದು ಮುಗಿದ ಸಮಯದಿಂದ ಈಗಿನ ಫಲಿತಾಂಶ ಆರಂಭವಾಗುವವರೆಗಿನ ಅಂತರವೂ ಕಾಣುತ್ತದೆ." },
      compare: { label: "ಎರಡು ಡಿ೧ ಕುಂಡಲಿಗಳ ಹೋಲಿಕೆ", description: "ಎರಡು ಫಲಿತಾಂಶಗಳಲ್ಲಿ Compare ಒತ್ತಿ, ನಂತರ View comparison ತೆರೆಯಿರಿ. ಯಾವ ಗ್ರಹಗಳು ಅದೇ ರಾಶಿಯಲ್ಲಿವೆ, ಯಾವ ಗ್ರಹಗಳ ರಾಶಿ ಬದಲಾಗಿದೆ ಎಂಬುದನ್ನು ಕುಂಡಲಿಗಳಲ್ಲಿ ಮತ್ತು ಪಟ್ಟಿಯಲ್ಲಿ ನೋಡಬಹುದು." },
      link: { label: "ಹುಡುಕಾಟದ ಕೊಂಡಿಯನ್ನು ನಕಲಿಸಿ", description: "ದಿನಾಂಕಗಳು, ಸ್ಥಳ, ಅಯನಾಂಶ, ಗ್ರಹಸ್ಥಿತಿಗಳು, ನಕ್ಷತ್ರ ಮತ್ತು ಪಾದ ಕೊಂಡಿಯಲ್ಲಿ ಸೇರುತ್ತವೆ. ಕೊಂಡಿಯನ್ನು ತೆರೆದು Find matching times ಒತ್ತಿದರೆ ಅದೇ ಆಯ್ಕೆಗಳೊಂದಿಗೆ ಹುಡುಕಾಟವನ್ನು ಮರುಚಲಾಯಿಸಬಹುದು." },
    },
    exerciseTitle: "ವಿದ್ಯಾರ್ಥಿಗಳಿಗೆ ಒಂದು ಅಭ್ಯಾಸ",
    exerciseExample: "ಕೃತ್ತಿಕಾ → ಕೃತ್ತಿಕಾ ೧ನೇ ಪಾದ → ಕೃತ್ತಿಕಾ ೧ನೇ ಪಾದ + ಮೇಷ ಲಗ್ನ",
    exercise: [
      "ಒಂದೇ ದಿನಾಂಕ ವ್ಯಾಪ್ತಿ ಮತ್ತು ಸ್ಥಳವನ್ನು ಬಳಸಿ. ಪ್ರತಿ ಷರತ್ತು ಸೇರಿಸಿದಾಗ ಕಾಲಾವಧಿಗಳ ಸಂಖ್ಯೆ ಮತ್ತು ಒಟ್ಟು ಸಮಯ ಹೇಗೆ ಬದಲಾಗಬಹುದು ಎಂದು ಮೊದಲು ಊಹಿಸಿ. ನಂತರ ಹೋಲಿಕೆ ಪಟ್ಟಿಯಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.",
      "ಎರಡು ಅಥವಾ ಹೆಚ್ಚು ಫಲಿತಾಂಶಗಳಿದ್ದರೆ ಎರಡು ಕುಂಡಲಿಗಳನ್ನು ಹೋಲಿಸಿ. ಎರಡರಲ್ಲೂ ಹೊಂದುವ ಷರತ್ತುಗಳನ್ನು ಗುರುತಿಸಿ. ನೀವು ಆಯ್ಕೆ ಮಾಡದ ಗ್ರಹಗಳಲ್ಲಿ ಯಾವುದರ ರಾಶಿ ಬದಲಾಗಿದೆ ಎಂದು ಗಮನಿಸಿ.",
      "ಲೆಕ್ಕಾಚಾರದಲ್ಲಿ ಕಂಡ ಗ್ರಹಸ್ಥಿತಿಗಳನ್ನು ಮತ್ತು ಅವುಗಳ ಆಧಾರದ ಮೇಲೆ ನೀವು ನೀಡುವ ಜ್ಯೋತಿಷ್ಯ ವಿವರಣೆಯನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ದಾಖಲಿಸಿ.",
    ],
  },
  te: {
    title: "గ్రహస్థితుల పరిశోధన మార్గదర్శిని",
    close: "మూసివేయండి",
    languages: "సహాయ భాష",
    intro: "ఎంచుకున్న తేదీల మధ్య మీరు ఇచ్చిన గ్రహస్థితులు, లగ్నం లేదా జన్మ నక్షత్రం ఎప్పుడు సరిపడ్డాయో ఈ ఫైండర్ చూపిస్తుంది.",
    searchTitle: "సెర్చ్ ఎలా చేయాలి?",
    steps: [
      "ప్రారంభ తేదీ, ముగింపు తేదీ, ప్రదేశం ఎంచుకోండి. రెండు తేదీలూ సెర్చ్‌లో చేరుతాయి. ప్రదేశం ఆధారంగా లగ్నం, స్థానిక సమయాలు లెక్కిస్తారు. వాడుతున్న అయనాంశం ఫారమ్ కింద కనిపిస్తుంది.",
      "డి౧ చార్ట్ పైన ఒక గ్రహాన్ని లేదా లగ్నాన్ని ఎంచుకుని, చార్ట్‌లో కావాల్సిన రాశిని నొక్కండి. లగ్నాన్ని అమర్చితే భావ సంఖ్యలు కనిపిస్తాయి. ఒక షరతును తొలగించాలంటే సంబంధిత గ్రహాన్ని లేదా లగ్నాన్ని ఎంచుకుని Clear placement నొక్కండి.",
      "అవసరమైతే జన్మ నక్షత్రాన్ని, దాని పాదాన్ని ఎంచుకోండి. Any Pada అంటే నాలుగు పాదాలూ వర్తిస్తాయి. చంద్ర రాశిని కూడా చార్ట్‌లో పెట్టినప్పుడు, అది ఎంచుకున్న నక్షత్రం లేదా పాదానికి సరిపోవాలి.",
      "Find matching times నొక్కండి. సిద్ధంగా ఉన్న ఉదాహరణను చూడటానికి Try example నొక్కండి.",
    ],
    resultsTitle: "ఫలితాలను ఎలా చదవాలి?",
    results: {
      periods: { label: "సరిపడిన కాలవ్యవధులు", description: "ప్రతి వరుసలో అన్ని షరతులు కలిసి సరిపడిన ప్రారంభ సమయం, ముగింపు సమయం, నిడివి ఉంటాయి. View chart నొక్కితే ఆ కాలవ్యవధి మధ్య సమయానికి డి౧ నమూనా చార్ట్, అప్పటి జన్మ నక్షత్రం, పాదం కనిపిస్తాయి." },
      filters: { label: "దశలవారీ ఫిల్టర్ పోలిక", description: "ప్రతి వరుస ముందు వరుసలోని షరతులకు మరో షరతును చేర్చుతుంది. కాలవ్యవధుల సంఖ్య, వాటి మొత్తం నిడివి రెండూ చూడండి. లగ్నం చేర్చినప్పుడు ఒక పొడవైన కాలవ్యవధి చిన్న భాగాలుగా విడిపోవచ్చు. అప్పుడు భాగాల సంఖ్య పెరిగినా మొత్తం సరిపడిన సమయం తగ్గవచ్చు." },
      timeline: { label: "కాలరేఖ", description: "రంగు పట్టీలు సరిపడిన సమయాలను చూపిస్తాయి. నమూనా చార్ట్ తెరిస్తే సంబంధిత పట్టీ ప్రత్యేకంగా కనిపిస్తుంది. ముందరి ఫలితం ఉంటే, దాని ముగింపు నుంచి ఈ ఫలితం మొదలయ్యే వరకు ఉన్న విరామం కనిపిస్తుంది." },
      compare: { label: "రెండు డి౧ చార్ట్‌ల పోలిక", description: "రెండు ఫలితాల వద్ద Compare నొక్కి, View comparison తెరవండి. రెండు నమూనా చార్ట్‌లలో ఏ గ్రహాల రాశులు ఒకేలా ఉన్నాయో, ఏవి మారాయో పట్టికలో చూడవచ్చు." },
      link: { label: "సెర్చ్ లింక్‌ను కాపీ చేయడం", description: "తేదీలు, ప్రదేశం, అయనాంశం, గ్రహస్థితులు, నక్షత్రం, పాదం లింక్‌లో ఉంటాయి. విద్యార్థి లింక్ తెరిచి Find matching times నొక్కితే అదే ఎంపికలతో సెర్చ్ మళ్లీ నడుస్తుంది." },
    },
    exerciseTitle: "విద్యార్థికి ఒక అభ్యాసం",
    exerciseExample: "కృత్తిక → కృత్తిక ౧వ పాదం → కృత్తిక ౧వ పాదం + మేష లగ్నం",
    exercise: [
      "ఒకే తేదీ పరిధి, ప్రదేశం ఉంచండి. ప్రతి షరతు చేర్చినప్పుడు కాలవ్యవధుల సంఖ్య, మొత్తం నిడివి ఎలా మారతాయో ముందుగా ఊహించండి. తర్వాత పోలిక పట్టికతో సరిచూసుకోండి.",
      "రెండు లేదా అంతకంటే ఎక్కువ ఫలితాలు ఉంటే రెండు చార్ట్‌లను పోల్చండి. మీరు పెట్టిన షరతులు రెండింటిలోనూ ఎలా కనిపిస్తున్నాయో, మీరు ఎంచుకోని గ్రహాల్లో ఏవి రాశి మారాయో గుర్తించండి.",
      "గణనలో కనిపించిన గ్రహస్థితులను, వాటి ఆధారంగా చేసే జ్యోతిష్య వ్యాఖ్యానాన్ని వేరుగా నమోదు చేయండి.",
    ],
  },
};
