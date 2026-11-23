import type { HelpDialogCopy, HelpLanguage } from "./HelpDialog";

interface GuideSection {
  title: string;
  steps: string[];
}

interface FinderGuide extends HelpDialogCopy {
  intro: string;
  sections: GuideSection[];
  exercise: GuideSection;
}

export const DASHA_GOCHARA_HELP_COPY: Record<HelpLanguage, FinderGuide> = {
  en: {
    title: "Dasha & Gochara Finder Guide",
    close: "Close",
    languages: "Help language",
    intro: "Study how natal chart connections, Vimshottari Dasha and planetary transits overlap. Use a finder to search a date range, or Study Timeline to examine one moment closely.",
    sections: [
      { title: "Choose a birth chart", steps: [
        "Under Saved Profile, select a saved birth chart or choose Fictional practice chart to learn without entering personal details.",
        "Under Manual Input, select Lagna or a planet and tap its Rashi on the D1 chart. Place at least Lagna and the Moon. Enter the birth date, time, city and the Moon’s degrees within its Rashi (0 to less than 30), then select Apply Chart. The Moon’s position is used to calculate the Dasha periods.",
        "To try manual entry with ready-made values, select Load practice example, then Apply Chart. Search times are shown in the birth city’s local time.",
      ] },
      { title: "Search by house and significator · Bhava Timing Finder", steps: [
        "Choose a Bhava, its Karaka for the topic you are studying, and a start and end date. Both dates are included.",
        "Read Natal chart evidence for the house counted from Lagna, its lord, its occupants and the selected Karaka. In a manual chart, place both the house lord and the Karaka before searching. Missing occupants can affect the matches.",
        "Under Search rules, choose Janma Lagna or Janma Rashi as the reference for the transit target. This changes the target Rashi for Guru and Shani. The natal house evidence is always counted from Lagna.",
        "Select Find matching periods. A match requires at least one active Mahadasha, Antardasha or Pratyantardasha lord to be the natal house lord, an occupant or the selected Karaka. During that period, Guru and Shani must both occupy or fully aspect the target Rashi.",
      ] },
      { title: "Search for marriage-related overlaps · Double Transit Finder", steps: [
        "In the section below Bhava Timing Finder, set the dates. Open Double transit and Dasha rules to see the target Rashis and the Dasha factors for your chart.",
        "Guru and Shani must both occupy or fully aspect the same target Rashi. The targets are the 7th house, the Rashi of the 7th lord, Lagna, the Rashi of the Lagna lord and Janma Rashi.",
        "At least one of the three active Dasha lords must be the 7th lord, an occupant of the natal 7th house, Shukra, the 2nd lord or the 11th lord. Select Find double transit periods to see the overlaps.",
      ] },
      { title: "Read the results", steps: [
        "Each card shows the start and end, the three Dasha lords, the reason for Dasha support, and how Guru and Shani connect to the target. Use Continuous matching ranges to identify uninterrupted periods. An Overall date span can include gaps.",
        "Guru Bala and Shani Bala are counted from Janma Rashi and are shown for interpretation. Guru is Stable in 2, 5, 7, 9, 11 and Partial in 1 or 10. Shani is Favourable in 3, 6, 11 and Neutral in 5, 7, 9, 10. Houses 12, 1, 2 indicate Sade Sati, 8 indicates Ashtama Shani and 4 indicates Ardhashtama Shani.",
        "Select View on chart to see the sample time within that period. Switch between D1 for natal placements and T1 for transit placements. If the search is empty, review the date range and the rule evidence before changing a setting.",
      ] },
      { title: "Examine one moment · Study Timeline", steps: [
        "Set Study date and Local time or move the date slider. Compare the three active Dashas with the D1 and T1 charts.",
        "Use Count houses from to compare the transit houses from Lagna or Janma Rashi. Select a house in T1 to see its connections and use Study observation to save your notes for that moment.",
      ] },
    ],
    exercise: { title: "Practice exercise · Marriage study", steps: [
      "Select Fictional practice chart. In Bhava Timing Finder choose Bhava 7 and Shukra, and search from 26 Jun 2027 to 20 Oct 2027. Repeat those dates in Double Transit Finder. Open a result under View on chart and check which Rashi both planets connect to and which Dasha lord supports the match.",
      "Record the natal evidence, Dasha support and transit support separately. Treat a matching interval as a period to study using these rules. A match alone cannot establish when an event will occur.",
    ] },
  },
  kn: {
    title: "ದಶಾ ಮತ್ತು ಗೋಚಾರ ಫೈಂಡರ್ ಮಾರ್ಗದರ್ಶಿ",
    close: "ಮುಚ್ಚಿ",
    languages: "ಸಹಾಯದ ಭಾಷೆ",
    intro: "ಜನ್ಮಜಾತಕದ ಸಂಬಂಧಗಳು, ವಿಂಶೋತ್ತರಿ ದಶೆ ಮತ್ತು ಗ್ರಹಗಳ ಗೋಚಾರ ಯಾವಾಗ ಒಂದೇ ಅವಧಿಯಲ್ಲಿ ಸೇರಿಬರುತ್ತವೆ ಎಂದು ಅಧ್ಯಯನ ಮಾಡಿ. ದಿನಾಂಕಗಳ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ಹುಡುಕಲು ಫೈಂಡರ್ ಬಳಸಿ. ಒಂದು ನಿರ್ದಿಷ್ಟ ಸಮಯವನ್ನು ಪರಿಶೀಲಿಸಲು Study Timeline ಬಳಸಿ.",
    sections: [
      { title: "ಜನ್ಮಜಾತಕವನ್ನು ಆಯ್ಕೆಮಾಡಿ", steps: [
        "Saved Profile ಅಡಿಯಲ್ಲಿ ಉಳಿಸಿದ ಜನ್ಮಜಾತಕವನ್ನು ಆಯ್ಕೆಮಾಡಿ. ವೈಯಕ್ತಿಕ ವಿವರಗಳನ್ನು ನಮೂದಿಸದೆ ಅಭ್ಯಾಸ ಮಾಡಲು Fictional practice chart ಆಯ್ಕೆಮಾಡಿ.",
        "Manual Input ಅಡಿಯಲ್ಲಿ ಲಗ್ನ ಅಥವಾ ಗ್ರಹವನ್ನು ಆಯ್ಕೆಮಾಡಿ, D1 ಚಕ್ರದಲ್ಲಿ ಅದರ ರಾಶಿಯನ್ನು ಒತ್ತಿ. ಕನಿಷ್ಠ ಲಗ್ನ ಮತ್ತು ಚಂದ್ರನನ್ನು ಇರಿಸಿ. ಜನ್ಮ ದಿನಾಂಕ, ಸಮಯ, ನಗರ ಮತ್ತು ಚಂದ್ರನು ತನ್ನ ರಾಶಿಯಲ್ಲಿ ಕ್ರಮಿಸಿದ ಅಂಶಗಳನ್ನು (0 ರಿಂದ 30 ಕ್ಕಿಂತ ಕಡಿಮೆ) ನಮೂದಿಸಿ Apply Chart ಒತ್ತಿ. ಚಂದ್ರನ ಸ್ಥಾನದಿಂದ ದಶಾವಧಿಗಳನ್ನು ಲೆಕ್ಕ ಹಾಕಲಾಗುತ್ತದೆ.",
        "ಸಿದ್ಧ ಉದಾಹರಣೆಗೆ Load practice example ಒತ್ತಿ, ನಂತರ Apply Chart ಒತ್ತಿ. ಫಲಿತಾಂಶದ ಸಮಯಗಳು ಜನ್ಮನಗರದ ಸ್ಥಳೀಯ ಸಮಯದಲ್ಲಿ ಕಾಣುತ್ತವೆ.",
      ] },
      { title: "ಭಾವ ಮತ್ತು ಕಾರಕದ ಆಧಾರದಲ್ಲಿ ಹುಡುಕಿ · Bhava Timing Finder", steps: [
        "ಅಧ್ಯಯನದ ವಿಷಯಕ್ಕೆ ಹೊಂದುವ ಭಾವ ಮತ್ತು ಕಾರಕವನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಆರಂಭ ಮತ್ತು ಅಂತ್ಯದ ದಿನಾಂಕಗಳನ್ನು ನೀಡಿ. ಎರಡೂ ದಿನಾಂಕಗಳು ಹುಡುಕಾಟದಲ್ಲಿ ಸೇರುತ್ತವೆ.",
        "Natal chart evidence ನಲ್ಲಿ ಲಗ್ನದಿಂದ ಎಣಿಸಿದ ಭಾವ, ಅದರ ಅಧಿಪತಿ, ಭಾವದಲ್ಲಿರುವ ಗ್ರಹಗಳು ಮತ್ತು ಆಯ್ಕೆ ಮಾಡಿದ ಕಾರಕವನ್ನು ನೋಡಿ. ಕೈಯಾರೆ ರಚಿಸಿದ ಜಾತಕದಲ್ಲಿ ಹುಡುಕುವ ಮೊದಲು ಭಾವಾಧಿಪತಿ ಮತ್ತು ಕಾರಕನನ್ನು ಇರಿಸಿ. ಬಿಟ್ಟಿರುವ ಗ್ರಹಗಳಿಂದ ಫಲಿತಾಂಶಗಳು ಬದಲಾಗಬಹುದು.",
        "Search rules ನಲ್ಲಿ ಗೋಚಾರದ ಗುರಿ ರಾಶಿಯನ್ನು ಎಣಿಸಲು Janma Lagna ಅಥವಾ Janma Rashi ಆಯ್ಕೆಮಾಡಿ. ಇದರಿಂದ ಗುರು ಮತ್ತು ಶನಿಗೆ ಪರಿಶೀಲಿಸುವ ಗೋಚಾರದ ಗುರಿ ಬದಲಾಗುತ್ತದೆ. ಜನ್ಮಜಾತಕದ ಭಾವವನ್ನು ಯಾವಾಗಲೂ ಲಗ್ನದಿಂದ ಎಣಿಸಲಾಗುತ್ತದೆ.",
        "Find matching periods ಒತ್ತಿ. ನಡೆಯುವ ಮಹಾದಶೆ, ಅಂತರ್ದಶೆ ಅಥವಾ ಪ್ರತ್ಯಂತರ್ದಶೆಯ ಅಧಿಪತಿಗಳಲ್ಲಿ ಕನಿಷ್ಠ ಒಬ್ಬರು ಭಾವಾಧಿಪತಿ, ಆ ಭಾವದಲ್ಲಿರುವ ಗ್ರಹ ಅಥವಾ ಆಯ್ಕೆ ಮಾಡಿದ ಕಾರಕ ಆಗಿರಬೇಕು. ಅದೇ ಅವಧಿಯಲ್ಲಿ ಗುರು ಮತ್ತು ಶನಿ ಇಬ್ಬರೂ ಗುರಿ ರಾಶಿಯಲ್ಲಿರಬೇಕು ಅಥವಾ ಅದರ ಮೇಲೆ ಪೂರ್ಣ ದೃಷ್ಟಿ ಬೀಳಬೇಕು. ಒಬ್ಬರು ಅಲ್ಲಿದ್ದು ಇನ್ನೊಬ್ಬರು ದೃಷ್ಟಿಸುವುದೂ ಸರಿಹೊಂದುತ್ತದೆ.",
      ] },
      { title: "ವಿವಾಹ ಅಧ್ಯಯನಕ್ಕೆ ಹೊಂದುವ ಅವಧಿಗಳನ್ನು ಹುಡುಕಿ · Double Transit Finder", steps: [
        "Bhava Timing Finder ಕೆಳಗಿನ ವಿಭಾಗದಲ್ಲಿ ದಿನಾಂಕಗಳನ್ನು ನೀಡಿ. Double transit and Dasha rules ತೆರೆದು ನಿಮ್ಮ ಜಾತಕಕ್ಕೆ ಅನ್ವಯಿಸುವ ಗುರಿ ರಾಶಿಗಳು ಮತ್ತು ದಶಾ ನಿಯಮಗಳನ್ನು ನೋಡಿ.",
        "ಗುರು ಮತ್ತು ಶನಿ ಇಬ್ಬರೂ ಒಂದೇ ಗುರಿ ರಾಶಿಯನ್ನು ಸ್ಥಿತಿ ಅಥವಾ ಪೂರ್ಣ ದೃಷ್ಟಿಯಿಂದ ಸಂಪರ್ಕಿಸಬೇಕು. ಗುರಿಗಳು 7ನೇ ಭಾವ, 7ನೇ ಭಾವಾಧಿಪತಿ ಇರುವ ರಾಶಿ, ಲಗ್ನ, ಲಗ್ನಾಧಿಪತಿ ಇರುವ ರಾಶಿ ಮತ್ತು ಜನ್ಮರಾಶಿ.",
        "ನಡೆಯುವ ಮೂರು ದಶಾಧಿಪತಿಗಳಲ್ಲಿ ಕನಿಷ್ಠ ಒಬ್ಬರು 7ನೇ ಭಾವಾಧಿಪತಿ, ಜನ್ಮಜಾತಕದ 7ನೇ ಭಾವದಲ್ಲಿರುವ ಗ್ರಹ, ಶುಕ್ರ, 2ನೇ ಅಥವಾ 11ನೇ ಭಾವಾಧಿಪತಿ ಆಗಿರಬೇಕು. Find double transit periods ಒತ್ತಿ.",
      ] },
      { title: "ಫಲಿತಾಂಶಗಳನ್ನು ಓದಿ", steps: [
        "ಪ್ರತಿ ಕಾರ್ಡ್‌ನಲ್ಲಿ ಆರಂಭ, ಅಂತ್ಯ, ಮೂರು ದಶಾಧಿಪತಿಗಳು, ದಶಾ ಬೆಂಬಲಕ್ಕೆ ಕಾರಣ ಮತ್ತು ಗುರು–ಶನಿಯು ಗುರಿ ರಾಶಿಯನ್ನು ಹೇಗೆ ಸಂಪರ್ಕಿಸುತ್ತವೆ ಎಂಬುದನ್ನು ನೋಡಿ. Continuous matching ranges ನಲ್ಲಿ ಅಂತರವಿಲ್ಲದ ಅವಧಿಗಳು ಕಾಣುತ್ತವೆ. Overall date span ನಲ್ಲಿ ಮಧ್ಯಂತರಗಳು ಇರಬಹುದು.",
        "ಗುರುಬಲ ಮತ್ತು ಶನಿಬಲವನ್ನು ಜನ್ಮರಾಶಿಯಿಂದ ಎಣಿಸಿ ವಿವರಣೆಗೆ ತೋರಿಸಲಾಗುತ್ತದೆ. ಗುರು 2, 5, 7, 9, 11 ರಲ್ಲಿ ಸ್ಥಿರ ಬಲ, 1 ಅಥವಾ 10 ರಲ್ಲಿ ಭಾಗಶಃ ಬಲ ಹೊಂದಿರುತ್ತದೆ. ಶನಿ 3, 6, 11 ರಲ್ಲಿ ಅನುಕೂಲ, 5, 7, 9, 10 ರಲ್ಲಿ ತಟಸ್ಥ. 12, 1, 2 ರಲ್ಲಿ ಸಾಡೇಸಾತಿ, 8 ರಲ್ಲಿ ಅಷ್ಟಮ ಶನಿ, 4 ರಲ್ಲಿ ಅರ್ಧಾಷ್ಟಮ ಶನಿ.",
        "View on chart ಒತ್ತಿ ಆ ಅವಧಿಯ ಮಾದರಿ ಸಮಯವನ್ನು ನೋಡಿ. ಜನ್ಮಸ್ಥಿತಿಗೆ D1, ಗೋಚಾರ ಸ್ಥಿತಿಗೆ T1 ಆಯ್ಕೆಮಾಡಿ. ಫಲಿತಾಂಶ ಸಿಗದಿದ್ದರೆ ದಿನಾಂಕಗಳು ಮತ್ತು ಹುಡುಕಾಟದ ನಿಯಮಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.",
      ] },
      { title: "ಒಂದು ನಿರ್ದಿಷ್ಟ ಸಮಯವನ್ನು ಪರಿಶೀಲಿಸಿ · Study Timeline", steps: [
        "Study date ಮತ್ತು Local time ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ದಿನಾಂಕದ ಸ್ಲೈಡರ್ ಸರಿಸಿ. ಆ ಸಮಯದ ಮೂರು ದಶೆಗಳನ್ನು D1 ಮತ್ತು T1 ಚಕ್ರಗಳೊಂದಿಗೆ ಹೋಲಿಸಿ.",
        "Count houses from ಬಳಸಿ ಲಗ್ನ ಅಥವಾ ಜನ್ಮರಾಶಿಯಿಂದ ಗೋಚಾರ ಭಾವಗಳನ್ನು ಎಣಿಸಿ. T1 ನಲ್ಲಿ ಒಂದು ಭಾವ ಆಯ್ಕೆಮಾಡಿ ಅದರ ಸಂಬಂಧಗಳನ್ನು ನೋಡಿ. ಆ ಸಮಯದ ಟಿಪ್ಪಣಿಗಳನ್ನು Study observation ನಲ್ಲಿ ಉಳಿಸಿ.",
      ] },
    ],
    exercise: { title: "ಅಭ್ಯಾಸ · ವಿವಾಹ ಅಧ್ಯಯನ", steps: [
      "Fictional practice chart ಆಯ್ಕೆಮಾಡಿ. Bhava Timing Finder ನಲ್ಲಿ 7ನೇ ಭಾವ ಮತ್ತು ಶುಕ್ರ ಆಯ್ಕೆಮಾಡಿ, 26 ಜೂನ್ 2027 ರಿಂದ 20 ಅಕ್ಟೋಬರ್ 2027 ರವರೆಗೆ ಹುಡುಕಿ. ಅದೇ ದಿನಾಂಕಗಳನ್ನು Double Transit Finder ನಲ್ಲೂ ಬಳಸಿ. View on chart ಮೂಲಕ ಎರಡೂ ಗ್ರಹಗಳು ಸಂಪರ್ಕಿಸುವ ರಾಶಿ ಮತ್ತು ಬೆಂಬಲ ನೀಡಿದ ದಶಾಧಿಪತಿಯನ್ನು ಗುರುತಿಸಿ.",
      "ಜನ್ಮಜಾತಕದ ಸಂಬಂಧ, ದಶಾ ಬೆಂಬಲ ಮತ್ತು ಗೋಚಾರ ಬೆಂಬಲವನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ದಾಖಲಿಸಿ. ಹೊಂದಿದ ಅವಧಿಯನ್ನು ಈ ನಿಯಮಗಳ ಆಧಾರದಲ್ಲಿ ಅಧ್ಯಯನ ಮಾಡಿ. ಆ ಹೊಂದಾಣಿಕೆಯೊಂದರಿಂದಲೇ ಘಟನೆಯ ದಿನಾಂಕವನ್ನು ನಿರ್ಧರಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.",
    ] },
  },
  te: {
    title: "దశా–గోచార ఫైండర్ వాడుక మార్గదర్శిని",
    close: "మూసివేయండి",
    languages: "సహాయ భాష",
    intro: "జన్మజాతక సంబంధాలు, విమ్శోత్తరి దశ, గ్రహాల గోచారం ఏ కాలంలో కలుస్తాయో అధ్యయనం చేయండి. తేదీల పరిధిలో వెతకడానికి ఫైండర్‌ను, ఒక నిర్దిష్ట సమయాన్ని పరిశీలించడానికి Study Timeline‌ను వాడండి.",
    sections: [
      { title: "జన్మజాతకాన్ని ఎంచుకోండి", steps: [
        "Saved Profile కింద సేవ్ చేసిన జన్మజాతకాన్ని ఎంచుకోండి. వ్యక్తిగత వివరాలు ఇవ్వకుండా అభ్యాసం చేయడానికి Fictional practice chart ఎంచుకోండి.",
        "Manual Input కింద లగ్నం లేదా గ్రహాన్ని ఎంచుకుని, D1 చక్రంలో దాని రాశిని నొక్కండి. కనీసం లగ్నం, చంద్రుణ్ణి ఉంచండి. జన్మ తేదీ, సమయం, నగరం, చంద్రుడు తన రాశిలో ఉన్న డిగ్రీలు (0 నుంచి 30 కంటే తక్కువ) నమోదు చేసి Apply Chart నొక్కండి. చంద్రస్థానం ఆధారంగా దశా కాలాలు లెక్కిస్తారు.",
        "సిద్ధంగా ఉన్న నమూనా కోసం Load practice example నొక్కి, తర్వాత Apply Chart నొక్కండి. వెతుకులాట ఫలితాల్లో సమయాలు జన్మనగర స్థానిక కాలమానంలో కనిపిస్తాయి.",
      ] },
      { title: "భావం, కారకుడి ఆధారంగా వెతకండి · Bhava Timing Finder", steps: [
        "అధ్యయనం చేసే అంశానికి సంబంధించిన భావాన్ని, కారకుణ్ణి ఎంచుకోండి. ప్రారంభ, ముగింపు తేదీలు ఇవ్వండి. ఆ రెండు తేదీలూ వెతుకులాటలో కలుస్తాయి.",
        "Natal chart evidence కింద లగ్నం నుంచి లెక్కించిన భావం, భావాధిపతి, ఆ భావంలోని గ్రహాలు, ఎంచుకున్న కారకుణ్ణి చూడండి. చేతితో జాతకం నమోదు చేసినప్పుడు వెతకడానికి ముందు భావాధిపతిని, కారకుణ్ణి చక్రంలో ఉంచండి. నమోదు చేయని గ్రహాల వల్ల కొన్ని కాలాలు ఫలితాల్లో కనిపించకపోవచ్చు.",
        "Search rules కింద జన్మలగ్నం లేదా జన్మరాశి నుంచి గోచార భావాన్ని లెక్కించవచ్చు. ఈ ఎంపిక గురు–శనికి పరిశీలించే లక్ష్య రాశిని మారుస్తుంది. జన్మజాతక భావాన్ని ఎల్లప్పుడూ లగ్నం నుంచే లెక్కిస్తారు.",
        "Find matching periods నొక్కండి. నడుస్తున్న మహాదశ, అంతర్దశ, ప్రత్యంతర్దశ అధిపతుల్లో కనీసం ఒకరు భావాధిపతి, ఆ భావంలోని గ్రహం లేదా ఎంచుకున్న కారకుడు అయి ఉండాలి. అదే కాలంలో గురు, శని ఇద్దరూ లక్ష్య రాశిలో స్థితి లేదా దానిపై పూర్ణ దృష్టి కలిగి ఉండాలి.",
      ] },
      { title: "వివాహ అధ్యయనానికి సరిపడే కాలాలు · Double Transit Finder", steps: [
        "భావ టైమింగ్ ఫైండర్ కింద తేదీలు ఇవ్వండి. మీ జాతకానికి వర్తించే లక్ష్య రాశులు, దశా నియమాలను తెలుసుకోవడానికి Double transit and Dasha rules తెరవండి.",
        "గురు, శని ఇద్దరూ ఒకే లక్ష్య రాశిని స్థితి లేదా పూర్ణ దృష్టి ద్వారా ప్రభావితం చేయాలి. లక్ష్యాలు 7వ భావం, 7వ భావాధిపతి ఉన్న రాశి, లగ్నం, లగ్నాధిపతి ఉన్న రాశి, జన్మరాశి.",
        "నడుస్తున్న 3 దశల అధిపతుల్లో కనీసం ఒకరు 7వ భావాధిపతి, జన్మజాతకంలోని 7వ భావంలో ఉన్న గ్రహం, శుక్రుడు, 2వ భావాధిపతి లేదా 11వ భావాధిపతి అయి ఉండాలి. Find double transit periods నొక్కండి.",
      ] },
      { title: "ఫలితాలను అర్థం చేసుకోండి", steps: [
        "ప్రతి కార్డులో మొదలు, ముగింపు, 3 దశాధిపతులు, దశా మద్దతుకు కారణం, లక్ష్య రాశితో గురు–శని సంబంధం కనిపిస్తాయి. Continuous matching ranges లో విరామం లేని కాలాలను చూడండి. Overall date span లో మధ్యలో విరామాలు ఉండవచ్చు.",
        "గురుబలం, శనిబలాన్ని జన్మరాశి నుంచి లెక్కించి విశ్లేషణ కోసం చూపిస్తారు. గురువు 2, 5, 7, 9, 11లో స్థిరబలం, 1 లేదా 10లో పాక్షిక బలం కలిగి ఉంటాడు. శని 3, 6, 11లో శుభం, 5, 7, 9, 10లో తటస్థం. 12, 1, 2లో సాడేసాతి, 8లో అష్టమ శని, 4లో అర్ధాష్టమ శని చూపిస్తాయి.",
        "View on chart నొక్కితే ఆ కాలంలోని ఒక నమూనా సమయం కనిపిస్తుంది. జన్మస్థితికి D1, గోచార స్థితికి T1 ఎంచుకోండి. ఫలితం రాకపోతే తేదీల పరిధిని, నియమాలకు సంబంధించిన వివరాలను పరిశీలించండి.",
      ] },
      { title: "ఒక నిర్దిష్ట సమయాన్ని పరిశీలించండి · Study Timeline", steps: [
        "Study date, Local time ఎంచుకోండి లేదా తేదీ స్లైడర్ కదపండి. ఆ సమయంలో నడుస్తున్న 3 దశలను D1, T1 చక్రాలతో పోల్చండి.",
        "Count houses from ద్వారా లగ్నం లేదా జన్మరాశి నుంచి గోచార భావాలను లెక్కించండి. T1లో భావాన్ని ఎంచుకుని దాని సంబంధాలను చూడండి. ఆ సమయానికి మీ పరిశీలనను Study observationలో సేవ్ చేయండి.",
      ] },
    ],
    exercise: { title: "అభ్యాసం · వివాహ అధ్యయనం", steps: [
      "Fictional practice chart ఎంచుకోండి. Bhava Timing Finderలో 7వ భావం, శుక్రుణ్ణి ఎంచుకుని 26 జూన్ 2027 నుంచి 20 అక్టోబర్ 2027 వరకు వెతకండి. అవే తేదీలను Double Transit Finderలో ప్రయత్నించండి. View on chart తెరిచి రెండు గ్రహాలూ ఏ రాశిని ప్రభావితం చేస్తున్నాయో, ఏ దశాధిపతి మద్దతు ఇచ్చాడో గుర్తించండి.",
      "జన్మజాతక సంబంధం, దశా మద్దతు, గోచార మద్దతును విడివిడిగా రాసుకోండి. సరిపోలిన కాలాన్ని ఈ నియమాల ఆధారంగా అధ్యయనం చేయండి. ఆ సరిపోలిక ఒక్కదానితో సంఘటన తేదీని నిర్ధారించలేం.",
    ] },
  },
};
