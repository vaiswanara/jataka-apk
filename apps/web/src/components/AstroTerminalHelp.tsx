import HelpDialog, { type HelpLanguage } from "./HelpDialog";

const copy = {
  te: {
    title: "ఆస్ట్రో టెర్మినల్ వాడుక మార్గదర్శిని",
    close: "మూసివేయండి",
    languages: "సహాయ భాష",
    intro: "కింద ఉన్న Terminal command పెట్టెలో ఆదేశాన్ని టైప్ చేసి Enter లేదా Run నొక్కండి. పైన ఉన్న షార్ట్‌కట్ బటన్లతో నేరుగా ఆదేశం నడపవచ్చు. మునుపటి ఆదేశాలను తిరిగి తెచ్చుకోవడానికి ↑ లేదా ↓ వాడండి.",
    sections: ["జాతకం, ప్రదేశం", "సేవ్ చేసిన జాతకాలు", "విద్యార్థుల అభ్యాసం", "పంచాంగం, ముహూర్తం", "గ్రహస్థితులు, దశలు, జాతక పొంతన", "కస్టమ్ జాతక సూత్రాలు", "టెర్మినల్ నియంత్రణలు"],
  },
  kn: {
    title: "ಆಸ್ಟ್ರೋ ಟರ್ಮಿನಲ್ ಬಳಕೆಯ ಮಾರ್ಗದರ್ಶಿ",
    close: "ಮುಚ್ಚಿ",
    languages: "ಸಹಾಯದ ಭಾಷೆ",
    intro: "ಕೆಳಗಿನ Terminal command ಪೆಟ್ಟಿಗೆಯಲ್ಲಿ ಆಜ್ಞೆ ಬರೆದು Enter ಅಥವಾ Run ಒತ್ತಿ. ಮೇಲಿನ ಶಾರ್ಟ್‌ಕಟ್ ಬಟನ್‌ಗಳಿಂದ ಆಜ್ಞೆಯನ್ನು ನೇರವಾಗಿ ಚಲಾಯಿಸಬಹುದು. ಹಿಂದಿನ ಆಜ್ಞೆಗಳನ್ನು ಮತ್ತೆ ತರಲು ↑ ಅಥವಾ ↓ ಬಳಸಿ.",
    sections: ["ಜನ್ಮಜಾತಕ ಮತ್ತು ಸ್ಥಳ", "ಉಳಿಸಿದ ಜಾತಕಗಳು", "ವಿದ್ಯಾರ್ಥಿಗಳ ಅಭ್ಯಾಸ", "ಪಂಚಾಂಗ ಮತ್ತು ಮುಹೂರ್ತ", "ಗ್ರಹಸ್ಥಿತಿ, ದಶೆ ಮತ್ತು ಜಾತಕ ಹೊಂದಾಣಿಕೆ", "ಕಸ್ಟಮ್ ಜಾತಕ ಸೂತ್ರಗಳು", "ಟರ್ಮಿನಲ್ ನಿಯಂತ್ರಣಗಳು"],
  },
  en: {
    title: "Astro Terminal guide",
    close: "Close",
    languages: "Help language",
    intro: "Type a command in the Terminal command field and press Enter or select Run. Select a shortcut above the results to run it directly. Use ↑ or ↓ to recall an earlier command.",
    sections: ["Birth chart and place", "Saved profiles", "Student practice", "Panchanga and Muhurtha", "Planet positions, Dasha and matching", "Custom Jataka formulas", "Terminal controls"],
  },
};

interface CommandExample {
  command: string;
  text: Record<HelpLanguage, string>;
}

const groups: readonly CommandExample[][] = [
  [
    { command: "chart", text: {
      te: "లోడ్ చేసిన జాతకాన్ని (Birth Chart) చూపిస్తుంది. జాతకం లోడ్ చేయకపోతే ప్రస్తుత తేదీ, సమయంతో చక్రాన్ని చూపిస్తుంది.",
      kn: "ಲೋಡ್ ಮಾಡಿದ ಜಾತಕವನ್ನು (Birth Chart) ತೋರಿಸುತ್ತದೆ. ಜಾತಕವನ್ನು ಲೋಡ್ ಮಾಡದಿದ್ದರೆ ಪ್ರಸ್ತುತ ದಿನಾಂಕ ಮತ್ತು ಸಮಯದ ಚಕ್ರವನ್ನು ತೋರಿಸುತ್ತದೆ.",
      en: "Show the loaded profile’s Birth Chart, or use the current date and time if no profile is loaded.",
    } },
    { command: "tchart", text: {
      te: "ప్రస్తుత (లేదా ఇచ్చిన) తేదీకి గోచార చక్రం (Transit Chart) చూపిస్తుంది. లోడ్ చేసిన జన్మ జాతకం అలాగే ఉంటుంది.",
      kn: "ಪ್ರಸ್ತುತ (ಅಥವಾ ನೀಡಿದ) ದಿನಾಂಕಕ್ಕೆ ಗೋಚಾರ ಚಕ್ರವನ್ನು (Transit Chart) ತೋರಿಸುತ್ತದೆ. ಲೋಡ್ ಮಾಡಿದ ಜನ್ಮ ಜಾತಕ ಹಾಗೆಯೇ ಇರುತ್ತದೆ.",
      en: "Show the Transit (Gocharam) chart for today or a given date without replacing the loaded birth profile.",
    } },
    { command: "pchart", text: {
      te: "ప్రస్తుత సిస్టమ్ తేదీ, సమయానికి తక్షణ ప్రశ్న చక్రం (Prashna Chart) చూపిస్తుంది.",
      kn: "ಪ್ರಸ್ತುತ ಸಿಸ್ಟಮ್ ದಿನಾಂಕ ಮತ್ತು ಸಮಯಕ್ಕೆ ತಕ್ಷಣದ ಪ್ರಶ್ನ ಚಕ್ರವನ್ನು (Prashna Chart) ತೋರಿಸುತ್ತದೆ.",
      en: "Calculate an instant Prashna chart using the current system date and time.",
    } },
    { command: "chart 2000-04-01 14:00 bengaluru", text: {
      te: "జన్మ తేదీ, 24 గంటల పద్ధతిలో స్థానిక సమయం, ప్రదేశం ఇవ్వండి. ప్రదేశం గుర్తించకపోతే తెరుచుకునే ఎంపికలో సరైన ప్రదేశాన్ని ఎంచుకోండి.",
      kn: "ಜನ್ಮ ದಿನಾಂಕ, 24 ಗಂಟೆಯ ಪದ್ಧತಿಯಲ್ಲಿ ಸ್ಥಳೀಯ ಸಮಯ ಮತ್ತು ಸ್ಥಳವನ್ನು ನೀಡಿ. ಸ್ಥಳ ಗುರುತಿಸಲಾಗದಿದ್ದರೆ ತೆರೆಯುವ ಆಯ್ಕೆಯಲ್ಲಿ ಸರಿಯಾದ ಸ್ಥಳವನ್ನು ಆರಿಸಿ.",
      en: "Enter the birth date, local time in 24-hour format and place. If the place is unknown, choose it in the location picker to resume.",
    } },
    { command: "place Mantralaya", text: {
      te: "ప్రదేశాన్ని వెతకండి లేదా అక్షాంశం, రేఖాంశం నమోదు చేయండి. నగరం కోసం నిల్వలో ఉన్న పేర్లు లేదా కీలు చూడాలంటే cities bengaluru ఇవ్వండి.",
      kn: "ಸ್ಥಳವನ್ನು ಹುಡುಕಿ ಅಥವಾ ಅಕ್ಷಾಂಶ, ರೇಖಾಂಶ ನಮೂದಿಸಿ. ಲಭ್ಯವಿರುವ ನಗರಗಳ ಹೆಸರು ಅಥವಾ ಕೀಗಳನ್ನು ನೋಡಲು cities bengaluru ಬಳಸಿ.",
      en: "Search for a place or enter coordinates in the picker. Use cities bengaluru to look up available city names and keys.",
    } },
  ],
  [
    { command: "profiles", text: {
      te: "సేవ్ చేసిన జాతకాలు, వాటి సంఖ్యలు చూడండి. మొదటి జాతకాన్ని ఎంచుకోవడానికి load 1 ఇవ్వండి. దాని చక్రాన్ని చూడటానికి chart ఇవ్వండి.",
      kn: "ಉಳಿಸಿದ ಜಾತಕಗಳ ಸಂಖ್ಯೆಗಳನ್ನು ನೋಡಿ. ಮೊದಲ ಜಾತಕಕ್ಕೆ load 1 ನೀಡಿ. ಅದರ ಚಕ್ರವನ್ನು ನೋಡಲು chart ನೀಡಿ.",
      en: "List saved profiles and their numbers. Run load 1 to activate the first profile, then chart to see its chart.",
    } },
    { command: "save Practice Chart", text: {
      te: "జన్మ తేదీ, సమయం ఇచ్చి లెక్కించిన చివరి చక్రాన్ని ఈ పేరుతో సేవ్ చేయండి. మొదటి జాతకం సమయం మార్చడానికి edit 1 time 14:30 ఇవ్వండి.",
      kn: "ಜನ್ಮ ದಿನಾಂಕ ಮತ್ತು ಸಮಯ ನೀಡಿ ಲೆಕ್ಕ ಹಾಕಿದ ಕೊನೆಯ ಚಕ್ರವನ್ನು ಈ ಹೆಸರಿನಲ್ಲಿ ಉಳಿಸಿ. ಮೊದಲ ಜಾತಕದ ಸಮಯ ಬದಲಿಸಲು edit 1 time 14:30 ಬಳಸಿ.",
      en: "Save the last chart calculated with an explicit date and time. For example, edit 1 time 14:30 updates the first profile’s birth time.",
    } },
    { command: "delete 1", text: {
      te: "తొలగించబోయే జాతకం వివరాలను ముందు చూడండి. సరైన జాతకమే అని చూసుకున్నాక delete 1 --confirm ఇస్తే అది తొలగుతుంది.",
      kn: "ಅಳಿಸುವ ಮೊದಲು ಜಾತಕದ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ. ಸರಿಯಾದ ಜಾತಕ ಎಂದು ಖಚಿತಪಡಿಸಿಕೊಂಡ ನಂತರ delete 1 --confirm ನೀಡಿ.",
      en: "Preview the profile before deletion. After checking the preview, use delete 1 --confirm to delete it.",
    } },
  ],
  [
    { command: "practice 3 12 9 7 11 8 11 7 4 10", text: {
      te: "అభ్యాస చక్రాన్ని రూపొందించండి. La Su Ch Ku Bu Gu Sk Sa Ra Ke క్రమంలో 10 రాశి సంఖ్యలు ఇవ్వండి. మేషం 1 నుంచి మీనం 12 వరకు లెక్కించండి. సంఖ్యలను ఖాళీ లేదా కామాతో వేరు చేయవచ్చు.",
      kn: "ಅಭ್ಯಾಸ ಚಕ್ರ ರಚಿಸಿ. La Su Ch Ku Bu Gu Sk Sa Ra Ke ಕ್ರಮದಲ್ಲಿ 10 ರಾಶಿ ಸಂಖ್ಯೆಗಳನ್ನು ನೀಡಿ. ಮೇಷ 1 ರಿಂದ ಮೀನ 12 ರವರೆಗೆ ಎಣಿಸಿ. ಸಂಖ್ಯೆಗಳ ನಡುವೆ ಖಾಲಿ ಜಾಗ ಅಥವಾ ಅಲ್ಪವಿರಾಮ ಬಳಸಿ.",
      en: "Build a practice chart with 10 Rashi numbers in this order: La Su Ch Ku Bu Gu Sk Sa Ra Ke. Count from Mesha 1 to Meena 12 and separate the numbers with spaces or commas.",
    } },
    { command: "bhava 7", text: {
      te: "ముందుగా chart, load లేదా practice వాడండి. తర్వాత bhava 7తో 7వ భావంలోని గ్రహాలు, పూర్ణ దృష్టులు, భావాధిపతిని చూడండి. graha Skతో శుక్రుడి స్థితి, అధిపత్యాలు, దృష్టులు చూడండి.",
      kn: "ಮೊದಲು chart, load ಅಥವಾ practice ಬಳಸಿ. ನಂತರ bhava 7 ಮೂಲಕ 7ನೇ ಭಾವದಲ್ಲಿರುವ ಗ್ರಹಗಳು, ಪೂರ್ಣ ದೃಷ್ಟಿಗಳು ಮತ್ತು ಭಾವಾಧಿಪತಿಯನ್ನು ನೋಡಿ. graha Sk ಮೂಲಕ ಶುಕ್ರನ ಸ್ಥಾನ, ಅಧಿಪತ್ಯ ಮತ್ತು ದೃಷ್ಟಿಗಳನ್ನು ನೋಡಿ.",
      en: "Start with chart, load or practice. Use bhava 7 to see occupants, incoming full aspects and the 7th lord. Use graha Sk to inspect Sukra’s placement, lordships and aspects.",
    } },
    { command: "strength 7 Sk", text: {
      te: "7వ భావం, శుక్రుడు, 7వ భావాధిపతి బలాల పరిశీలన చదవండి. ఇతర అభ్యాస ఉదాహరణలకు learn ఇవ్వండి.",
      kn: "7ನೇ ಭಾವಬಲ, ಶುಕ್ರನ ಕಾರಕಬಲ ಮತ್ತು 7ನೇ ಭಾವಾಧಿಪತಿ ಬಲವನ್ನು ಪರಿಶೀಲಿಸಿ. ಇತರ ಅಭ್ಯಾಸ ಉದಾಹರಣೆಗಳಿಗೆ learn ಬಳಸಿ.",
      en: "Inspect Bhava Bala, Sukra’s Karaka Bala and the 7th lord’s strength. Run learn for a quick student command reference.",
    } },
  ],
  [
    { command: "panchang 2026-11-25 tirupati", text: {
      te: "రోజువారీ తిథి, వారం, నక్షత్రం, యోగం, కరణం చూడండి. ప్రొఫైల్ లోడ్ అయి ఉంటే జన్మ తేదీది, లేకుంటే నేటిది చూపిస్తుంది. నేటి కోసం panchang today లేదా muhurtha today వాడండి.",
      kn: "ದೈನಂದಿನ ತಿಥಿ, ವಾರ, ನಕ್ಷತ್ರ, ಯೋಗ ಮತ್ತು ಕರಣ ನೋಡಿ. ಪ್ರೊಫೈಲ್ ಲೋಡ್ ಆಗಿದ್ದರೆ ಜನ್ಮ ದಿನಾಂಕದ್ದು, ಇಲ್ಲದಿದ್ದರೆ ಇಂದಿನದು ತೋರಿಸುತ್ತದೆ. ಇಂದಿನದಕ್ಕೆ panchang today ಅಥವಾ muhurtha today ಬಳಸಿ.",
      en: "See Tithi, Vara, Nakshatra, Yoga and Karana. Uses the loaded profile’s birth date when active, or today’s date. Use panchang today or muhurtha today for today.",
    } },
    { command: "finder --event marriage --from 2026-11-25 --to 2026-12-31 --city hyderabad", text: {
      te: "ఇచ్చిన తేదీల పరిధిలో పంచాంగ శుద్ధి, వివాహ నియమాలకు సరిపోయే రోజులను వెతకండి. ప్రారంభ, ముగింపు తేదీలు రెండూ లెక్కలోకి వస్తాయి. నగరం ఇవ్వకపోతే placeతో ఎంచుకున్న ప్రదేశం లేదా యాప్ సెట్టింగ్స్‌లోని నగరం వాడుతుంది.",
      kn: "ದಿನಾಂಕಗಳ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ಪಂಚಾಂಗ ಶುದ್ಧಿ ಮತ್ತು ವಿವಾಹ ನಿಯಮಗಳಿಗೆ ಹೊಂದುವ ದಿನಗಳನ್ನು ಹುಡುಕಿ. ಆರಂಭ ಮತ್ತು ಅಂತ್ಯದ ಎರಡೂ ದಿನಾಂಕಗಳು ಸೇರಿವೆ. ನಗರ ನೀಡದಿದ್ದರೆ place ಮೂಲಕ ಆಯ್ದ ಸ್ಥಳ ಅಥವಾ ಆ್ಯಪ್ ಸೆಟ್ಟಿಂಗ್ಸ್‌ನ ನಗರ ಬಳಸುತ್ತದೆ.",
      en: "Search both endpoints and the days between them for Panchanga Shuddhi and marriage conditions. Without an explicit city, the calendar commands use the selected place or the app’s default city.",
    } },
  ],
  [
    { command: "planets 2026-11-25 12:00", text: {
      te: "గ్రహాల రాశులు, డిగ్రీలు, వక్రగతి చూడండి. ప్రొఫైల్ లోడ్ అయి ఉంటే జన్మ గ్రహస్థితి, లేదా planets today తో ప్రస్తుత గ్రహస్థితి చూడవచ్చు.",
      kn: "ಗ್ರಹಗಳ ರಾಶಿ, ಅಂಶ ಮತ್ತು ವಕ್ರಗತಿ ನೋಡಿ. ಪ್ರೊಫೈಲ್ ಲೋಡ್ ಆಗಿದ್ದರೆ ಜನ್ಮ ಗ್ರಹಸ್ಥಿತಿ, ಅಥವಾ planets today ಮೂಲಕ ಪ್ರಸ್ತುತ ಗ್ರಹಸ್ಥಿತಿ ನೋಡಬಹುದು.",
      en: "See Graha positions, Rashi degrees and retrograde status. Uses the loaded profile when active, or run planets today for current positions.",
    } },
    { command: "dasha", text: {
      te: "విమ్శోత్తరి మహాదశల పట్టిక చూడండి. సేవ్ చేసిన జాతకానికి ముందుగా load ఇవ్వండి. గురు మహాదశలో అంతర్దశలు చూడటానికి MD Guru లేదా MD Gu ఇవ్వండి.",
      kn: "ವಿಂಶೋತ್ತರಿ ಮಹಾದಶೆಗಳ ಪಟ್ಟಿಯನ್ನು ನೋಡಿ. ಉಳಿಸಿದ ಜಾತಕಕ್ಕೆ ಮೊದಲು load ಬಳಸಿ. ಗುರು ಮಹಾದಶೆಯ ಅಂತರ್ದಶೆಗಳಿಗೆ MD Guru ಅಥವಾ MD Gu ಬಳಸಿ.",
      en: "Show the Vimshottari Mahadasha schedule. Use load first for a saved profile. Run MD Guru or MD Gu to see Guru Mahadasha’s Antardashas.",
    } },
    { command: "match 1 2", text: {
      te: "profilesలో కనిపించే సంఖ్యలను వరుడు, వధువు క్రమంలో ఇవ్వండి. అష్టకూట పట్టికలో ఒక్కో కూటం గుణాలు చూడండి.",
      kn: "profiles ನಲ್ಲಿ ಕಾಣುವ ಸಂಖ್ಯೆಗಳನ್ನು ವರ, ವಧು ಕ್ರಮದಲ್ಲಿ ನೀಡಿ. ಅಷ್ಟಕೂಟ ಪಟ್ಟಿಯಲ್ಲಿ ಪ್ರತಿ ಕೂಟದ ಅಂಕಗಳನ್ನು ನೋಡಿ.",
      en: "Enter the profile numbers shown by profiles in groom, bride order. Read the individual Kuta scores in the Ashtakuta table.",
    } },
  ],
  [
    { command: "check L1 is Strong AND Gu aspects H7", text: {
      te: "లోడ్ చేసిన లేదా లెక్కించిన జాతకంపై కస్టమ్ ఫార్ములాను పరీక్షించండి. check లేకుండా నేరుగా ఫార్ములాను టైప్ చేసినా పనిచేస్తుంది. D9:, D10:, T1:, AND, OR, in, aspects, conjunct, Parivartana, Association, SAV మొదలైనవి వాడవచ్చు.",
      kn: "ಲೋಡ್ ಮಾಡಿದ ಅಥವಾ ಲೆಕ್ಕ ಹಾಕಿದ ಜಾತಕದ ಮೇಲೆ ಕಸ್ಟಮ್ ಫಾರ್ಮುಲಾವನ್ನು ಪರೀಕ್ಷಿಸಿ. check ಇಲ್ಲದೆ ನೇರವಾಗಿ ಫಾರ್ಮುಲಾ ಟೈಪ್ ಮಾಡಿದರೂ ಕೆಲಸ ಮಾಡುತ್ತದೆ. D9:, D10:, T1:, AND, OR, in, aspects, conjunct, Parivartana, Association, SAV ಮುಂತಾದವುಗಳನ್ನು ಬಳಸಬಹುದು.",
      en: "Test any Jataka Analyzer custom formula against the loaded or last calculated chart. You can also type a valid formula directly without check. Supports D9:/T1: prefixes, AND, OR, in, aspects, conjunct, Parivartana, Association, SAV, and strength checks.",
    } },
    { command: "check --date 2026-12-01 MD in Gu AND T1: Gu from JR in H5", text: {
      te: "నిర్దిష్ట తేదీ (--date YYYY-MM-DD) కు దశ (MD, AD, PD, MD-AD) మరియు గోచార (T1:) నియమాలను పరీక్షించండి. జన్మ రాశి/లగ్నం (JR, JL), గోచార (TR, TL), ప్రశ్న (PR, PL) రిఫరెన్సులు వాడవచ్చు.",
      kn: "ನಿರ್ದಿಷ್ಟ ದಿನಾಂಕಕ್ಕೆ (--date YYYY-MM-DD) ದಶೆ (MD, AD, PD, MD-AD) ಮತ್ತು ಗೋಚಾರ (T1:) ನಿಯಮಗಳನ್ನು ಪರೀಕ್ಷಿಸಿ. ಜನ್ಮ ರಾಶಿ/ಲಗ್ನ (JR, JL), ಗೋಚಾರ (TR, TL), ಪ್ರಶ್ನ (PR, PL) ಉಲ್ಲೇಖಗಳನ್ನು ಬಳಸಬಹುದು.",
      en: "Evaluate active Dasha (MD, AD, PD, MD-AD) and Transit (T1:) conditions for a specific date using --date YYYY-MM-DD. Supports JR, JL, TR, TL, PR, PL reference anchors.",
    } },
    { command: "rules --passed", text: {
      te: "Jataka Analyzerలో సేవ్ చేసిన అన్ని కస్టమ్ రూల్స్‌ను ఒకేసారి రన్ చేయండి. ఫలితాలను వడపోయడానికి --passed, --failed, --date లేదా ఫిల్టర్ పదం (ఉదా: rules career) వాడండి.",
      kn: "Jataka Analyzerನಲ್ಲಿ ಉಳಿಸಿದ ಎಲ್ಲಾ ಕಸ್ಟಮ್ ನಿಯಮಗಳನ್ನು ಒಮ್ಮೆಲೇ ರನ್ ಮಾಡಿ. ಫಲಿತಾಂಶಗಳನ್ನು ಫಿಲ್ಟರ್ ಮಾಡಲು --passed, --failed, --date ಅಥವಾ ಹುಡುಕಾಟ ಪದವನ್ನು (ಉದಾ: rules career) ಬಳಸಿ.",
      en: "Run all saved Jataka Analyzer custom rules at once. Filter results with --passed, --failed, --date YYYY-MM-DD, or a keyword (for example, rules career).",
    } },
    { command: "scan Parivartana between L1 and L9 / who Gu is Exalted", text: {
      te: "సేవ్ చేసిన అన్ని జాతకాలపై ఒకేసారి కస్టమ్ ఫార్ములాను పరీక్షించి, సరిపోయిన ప్రొఫైల్స్ జాబితాను చూపిస్తుంది (scan కు who మరియు find అలియాస్‌లు).",
      kn: "ಉಳಿಸಿದ ಎಲ್ಲಾ ಜಾತಕಗಳ ಮೇಲೆ ಒಮ್ಮೆಲೇ ಕಸ್ಟಮ್ ಫಾರ್ಮುಲಾವನ್ನು ಪರೀಕ್ಷಿಸಿ, ಹೊಂದುವ ಪ್ರೊಫೈಲ್‌ಗಳ ಪಟ್ಟಿಯನ್ನು ತೋರಿಸುತ್ತದೆ (scan ಗೆ who ಮತ್ತು find ಅಲಿಯಾಸ್‌ಗಳು).",
      en: "Scan all saved birth profiles at once and list every profile that satisfies the formula (who and find are aliases for scan).",
    } },
    { command: "when gurubalam --from 2026-11-27 --to 2031-11-27", text: {
      te: "రాబోయే తేదీల పరిధిలో గోచార, దశ నియమాలు లేదా రెడీమేడ్ టెంప్లేట్లు (gurubalam, sadesati, ashtama, ardhashtama, dusthana, vivaha, career, santana, dhana, health మొదలైనవి) ఎప్పుడు PASS అవుతాయో వెతుకుతుంది. అన్ని టెంప్లేట్లకు templates ఇవ్వండి. సేవ్ చేసిన రూల్స్‌కు when-rule <పేరు> వాడండి.",
      kn: "ಮುಂದಿನ ದಿನಾಂಕಗಳ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ಗೋಚಾರ, ದಶಾ ನಿಯಮಗಳು ಅಥವಾ ರೆಡಿಮೇಡ್ ಟೆಂಪ್ಲೇಟ್‌ಗಳು (gurubalam, sadesati, ashtama, ardhashtama, dusthana, vivaha, career, santana, dhana, health ಇತ್ಯಾದಿ) ಯಾವಾಗ PASS ಆಗುತ್ತವೆ ಎಂದು ಹುಡುಕುತ್ತದೆ. ಎಲ್ಲಾ ಟೆಂಪ್ಲೇಟ್‌ಗಳಿಗೆ templates ನೀಡಿ. ಉಳಿಸಿದ ನಿಯಮಗಳಿಗೆ when-rule <ಹೆಸರು> ಬಳಸಿ.",
      en: "Find date windows when a transit/Dasha formula or built-in template (gurubalam, sadesati, ashtama, ardhashtama, dusthana, vivaha, career, santana, dhana, health, etc.) passes. Run templates to list all presets, or when-rule <name> for saved rules.",
    } },
    { command: "save-rule Dhana Yoga | L2 in H11 AND L11 in H2", text: {
      te: "టెర్మినల్‌లో పరీక్షించిన ఫార్ములాను నేరుగా Jataka Analyzer లో సేవ్ చేస్తుంది.",
      kn: "ಟರ್ಮಿನಲ್‌ನಲ್ಲಿ ಪರೀಕ್ಷಿಸಿದ ಫಾರ್ಮುಲಾವನ್ನು ನೇರವಾಗಿ Jataka Analyzer ಗೆ ಉಳಿಸುತ್ತದೆ.",
      en: "Save a tested formula directly into Jataka Analyzer custom rules.",
    } },
    { command: "compare 1 2 L1 is Strong", text: {
      te: "ఇద్దరు సేవ్ చేసిన వ్యక్తుల జాతకాలను పక్కపక్కనే పోల్చి చూస్తుంది. ఫార్ములా బదులు rules అని కూడా ఇవ్వవచ్చు.",
      kn: "ಉಳಿಸಿದ ಇಬ್ಬರು ವ್ಯಕ್ತಿಗಳ ಜಾತಕಗಳನ್ನು ಅಕ್ಕಪಕ್ಕ ಹೋಲಿಸಿ ತೋರಿಸುತ್ತದೆ. ಫಾರ್ಮುಲಾ ಬದಲು rules ಎಂದೂ ನೀಡಬಹುದು.",
      en: "Compare two saved profiles side-by-side on a formula, or pass rules to compare all saved rules.",
    } },
    { command: "explain / why L2 in H11 AND SAV H11 > H12", text: {
      te: "ఫలితంతో పాటు లగ్నం, ప్రస్తుత దశ, భావాధిపతి స్థితి మరియు SAV బిందువుల వివరాలను చూపిస్తుంది (explain కు why అలియాస్).",
      kn: "ಫಲಿತಾಂಶದೊಂದಿಗೆ ಲಗ್ನ, ಪ್ರಸ್ತುತ ದಶೆ, ಭಾವಾಧಿಪತಿ ಸ್ಥಾನ ಮತ್ತು SAV ಬಿಂದುಗಳ ವಿವರಗಳನ್ನು ತೋರಿಸುತ್ತದೆ (explain ಗೆ why ಅಲಿಯಾಸ್).",
      en: "Evaluate a formula and display underlying Lagna, active Dasha, House Lord placement and SAV bindu facts (why is an alias for explain).",
    } },
    { command: "tara", text: {
      te: "లోడ్ చేసిన జాతకానికి నేటి (లేదా ఇచ్చిన తేదీ) తారా బలం, చంద్ర బలం మరియు పంచాంగాన్ని చూపిస్తుంది.",
      kn: "ಲೋಡ್ ಮಾಡಿದ ಜಾತಕಕ್ಕೆ ಇಂದಿನ (ಅಥವಾ ನೀಡಿದ ದಿನಾಂಕದ) ತಾರಾ ಬಲ, ಚಂದ್ರ ಬಲ ಮತ್ತು ಪಂಚಾಂಗವನ್ನು ತೋರಿಸುತ್ತದೆ.",
      en: "Show Tara Bala, Chandra Bala and Panchanga for the loaded profile today or on a given date.",
    } },
    { command: "where Gu / where L7 / where L1 is Strong", text: {
      te: "ఒక గ్రహం లేదా భావాధిపతి (Gu, L7, L10, L5, L4) D1–D60, గోచార (T1), ప్రశ్న (P1) చక్రాలలో ఎక్కడ ఉన్నారో చూపిస్తుంది; లేదా ఫార్ములా ఇస్తే (where L1 is Strong, where Gu is Exalted, where Association between L9 and L10) ఏయే వర్గ చక్రాలలో PASS అయిందో వెతుకుతుంది. --transit లేదా --prashna కూడా వాడవచ్చు.",
      kn: "ಒಂದು ಗ್ರಹ ಅಥವಾ ಭಾವಾಧಿಪತಿ (Gu, L7, L10, L5, L4) D1–D60, ಗೋಚಾರ (T1), ಪ್ರಶ್ನ (P1) ಚಕ್ರಗಳಲ್ಲಿ ಎಲ್ಲಿದ್ದಾರೆ ಎಂದು ತೋರಿಸುತ್ತದೆ; ಅಥವಾ ಫಾರ್ಮುಲಾ ನೀಡಿದರೆ (where L1 is Strong, where Gu is Exalted, where Association between L9 and L10) ಯಾವ ವರ್ಗ ಚಕ್ರಗಳಲ್ಲಿ PASS ಆಗಿದೆ ಎಂದು ಹುಡುಕುತ್ತದೆ. --transit ಅಥವಾ --prashna ಸಹ ಬಳಸಬಹುದು.",
      en: "Show where a planet or house lord (Gu, L7, L10, L5, L4) sits across D1–D60, T1 and P1, or pass a formula (where L1 is Strong, where Gu is Exalted, where Association between L9 and L10) to scan which divisional charts satisfy it. Also supports --transit and --prashna.",
    } },
    { command: "timeline 10", text: {
      te: "రాబోయే 10 ఏళ్ల (లేదా 1–30 ఏళ్ల) గురు బలం, ఏల్నాటి/అష్టమ/అర్ధాష్టమ శని మరియు MD-AD దశల క్యాలెండర్ చూపిస్తుంది.",
      kn: "ಮುಂದಿನ 10 ವರ್ಷಗಳ (ಅಥವಾ 1–30 ವರ್ಷಗಳ) ಗುರು ಬಲ, ಸಾಡೇಸಾತಿ/ಅಷ್ಟಮ/ಅರ್ಧಾಷ್ಟಮ ಶನಿ ಮತ್ತು MD-AD ದಶಾ ಕಾಲರೇಖೆಯನ್ನು ತೋರಿಸುತ್ತದೆ.",
      en: "Show a multi-year (1–30 years) Guru Balam, Shani transits and MD-AD Dasha timeline.",
    } },
    { command: "what / what 2026-12-15", text: {
      te: "లోడ్ చేసిన జాతకానికి ఆ రోజు నడుస్తున్న MD/AD/PD, గురు బలం, శని గోచారాలు, తారా బలం, పంచాంగం అన్నీ ఒకే రిపోర్ట్‌లో చూపిస్తుంది.",
      kn: "ಲೋಡ್ ಮಾಡಿದ ಜಾತಕಕ್ಕೆ ಆ ದಿನ ನಡೆಯುತ್ತಿರುವ MD/AD/PD, ಗುರು ಬಲ, ಶನಿ ಗೋಚಾರ, ತಾರಾ ಬಲ, ಪಂಚಾಂಗ ಎಲ್ಲವನ್ನೂ ಒಂದೇ ವರದಿಯಲ್ಲಿ ತೋರಿಸುತ್ತದೆ.",
      en: "Show a complete daily snapshot (active MD/AD/PD, Guru Balam, Shani transits, Tara Bala, Panchanga and passing rules) for today or a given date.",
    } },
    { command: "sav", text: {
      te: "లోడ్ చేసిన జాతకంలోని 12 భావాల సర్వాష్టకవర్గ (SAV) బిందువుల పట్టికను చూపిస్తుంది.",
      kn: "ಲೋಡ್ ಮಾಡಿದ ಜಾತಕದ 12 ಭಾವಗಳ ಸರ್ವಾಷ್ಟಕವರ್ಗ (SAV) ಬಿಂದುಗಳ ಪಟ್ಟಿಯನ್ನು ತೋರಿಸುತ್ತದೆ.",
      en: "Show the 12-house Sarvashtakavarga (SAV) bindus table for the loaded chart.",
    } },
    { command: "yogas", text: {
      te: "జాతకంలో గజకేసరి, బుధాదిత్య, పంచ మహాపురుష, పరివర్తన యోగాలు మరియు కుజ దోషం వంటివి ఏమున్నాయో చూపిస్తుంది.",
      kn: "ಜಾತಕದಲ್ಲಿ ಗಜಕೇಸರಿ, ಬುಧಾದಿತ್ಯ, ಪಂಚ ಮಹಾಪುರುಷ, ಪರಿವರ್ತನ ಯೋಗಗಳು ಮತ್ತು ಕುಜ ದೋಷ ಮುಂತಾದವುಗಳನ್ನು ತೋರಿಸುತ್ತದೆ.",
      en: "Scan the loaded chart for classical yogas (Gajakesari, Budhaditya, Pancha Mahapurusha, Rajayogas, Parivartana) and Kuja Dosha.",
    } },
    { command: "export md", text: {
      te: "ప్రస్తుత టెర్మినల్ ఫలితాలను Markdown (.md) లేదా టెక్స్ట్ (.txt) ఫైల్‌గా డౌన్‌లోడ్ చేస్తుంది.",
      kn: "ಪ್ರಸ್ತುತ ಟರ್ಮಿನಲ್ ಫಲಿತಾಂಶಗಳನ್ನು Markdown (.md) ಅಥವಾ ಪಠ್ಯ (.txt) ಫೈಲ್ ಆಗಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡುತ್ತದೆ.",
      en: "Download the current terminal session results as a Markdown (.md) or text (.txt) file.",
    } },
  ],
  [
    { command: "theme amber", text: {
      te: "టెర్మినల్ రంగుల శైలిని మార్చండి. పాత మానిటర్‌లా అడ్డగీతలు చూపించడానికి crt on, తీసేయడానికి crt off ఇవ్వండి. ఇవే ఎంపికలు Settingsలోనూ ఉన్నాయి.",
      kn: "ಟರ್ಮಿನಲ್‌ನ ಬಣ್ಣದ ಶೈಲಿಯನ್ನು ಬದಲಿಸಿ. ಹಳೆಯ ಮಾನಿಟರ್‌ನಂತೆ ಅಡ್ಡ ಗೆರೆಗಳಿಗೆ crt on, ತೆಗೆಯಲು crt off ಬಳಸಿ. ಇದೇ ಆಯ್ಕೆಗಳು Settings ನಲ್ಲೂ ಇವೆ.",
      en: "Change the terminal theme. Use crt on or crt off to toggle the retro scanline effect. Both controls are also in Settings.",
    } },
    { command: "history", text: {
      te: "ఇప్పటివరకు ఇచ్చిన ఆదేశాలను చూడండి. ఫలితాలను తెర నుంచి తీసేయడానికి clear, టెర్మినల్ నుంచి బయటకు రావడానికి exit ఇవ్వండి. సంక్షిప్త ఆదేశాల సూచికకు help ఇవ్వండి.",
      kn: "ಹಿಂದೆ ನೀಡಿದ ಆಜ್ಞೆಗಳನ್ನು ನೋಡಿ. ಫಲಿತಾಂಶಗಳನ್ನು ತೆರೆಯಿಂದ ತೆಗೆದುಹಾಕಲು clear, ಟರ್ಮಿನಲ್‌ನಿಂದ ಹೊರಬರಲು exit ಬಳಸಿ. ಸಂಕ್ಷಿಪ್ತ ಆಜ್ಞೆಯ ಉಲ್ಲೇಖಕ್ಕೆ help ನೀಡಿ.",
      en: "List previous commands. Use clear to empty the results, exit to leave the terminal, or help for the plain-text command reference.",
    } },
  ],
];

export default function AstroTerminalHelp() {
  return (
    <HelpDialog translations={copy} buttonClassName="astro-term-btn astro-terminal-help-button">
      {(guide, language) => (
        <div className="astro-terminal-help-guide">
          <p>{guide.intro}</p>
          {groups.map((commands, index) => (
            <section key={guide.sections[index]}>
              <h3>{guide.sections[index]}</h3>
              <dl>
                {commands.map(({ command, text }) => (
                  <div key={command}>
                    <dt><code lang="en">{command}</code></dt>
                    <dd>{text[language]}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
    </HelpDialog>
  );
}
