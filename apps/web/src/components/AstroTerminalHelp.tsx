import HelpDialog, { type HelpLanguage } from "./HelpDialog";

const copy = {
  te: {
    title: "ఆస్ట్రో టెర్మినల్ వాడుక మార్గదర్శిని",
    close: "మూసివేయండి",
    languages: "సహాయ భాష",
    intro: "కింద ఉన్న Terminal command పెట్టెలో ఆదేశాన్ని టైప్ చేసి Enter లేదా Run నొక్కండి. పైన ఉన్న షార్ట్‌కట్ బటన్లతో నేరుగా ఆదేశం నడపవచ్చు. మునుపటి ఆదేశాలను తిరిగి తెచ్చుకోవడానికి ↑ లేదా ↓ వాడండి.",
    sections: ["జాతకం, ప్రదేశం", "సేవ్ చేసిన జాతకాలు", "విద్యార్థుల అభ్యాసం", "పంచాంగం, ముహూర్తం", "గ్రహస్థితులు, దశలు, జాతక పొంతన", "టెర్మినల్ నియంత్రణలు"],
  },
  kn: {
    title: "ಆಸ್ಟ್ರೋ ಟರ್ಮಿನಲ್ ಬಳಕೆಯ ಮಾರ್ಗದರ್ಶಿ",
    close: "ಮುಚ್ಚಿ",
    languages: "ಸಹಾಯದ ಭಾಷೆ",
    intro: "ಕೆಳಗಿನ Terminal command ಪೆಟ್ಟಿಗೆಯಲ್ಲಿ ಆಜ್ಞೆ ಬರೆದು Enter ಅಥವಾ Run ಒತ್ತಿ. ಮೇಲಿನ ಶಾರ್ಟ್‌ಕಟ್ ಬಟನ್‌ಗಳಿಂದ ಆಜ್ಞೆಯನ್ನು ನೇರವಾಗಿ ಚಲಾಯಿಸಬಹುದು. ಹಿಂದಿನ ಆಜ್ಞೆಗಳನ್ನು ಮತ್ತೆ ತರಲು ↑ ಅಥವಾ ↓ ಬಳಸಿ.",
    sections: ["ಜನ್ಮಜಾತಕ ಮತ್ತು ಸ್ಥಳ", "ಉಳಿಸಿದ ಜಾತಕಗಳು", "ವಿದ್ಯಾರ್ಥಿಗಳ ಅಭ್ಯಾಸ", "ಪಂಚಾಂಗ ಮತ್ತು ಮುಹೂರ್ತ", "ಗ್ರಹಸ್ಥಿತಿ, ದಶೆ ಮತ್ತು ಜಾತಕ ಹೊಂದಾಣಿಕೆ", "ಟರ್ಮಿನಲ್ ನಿಯಂತ್ರಣಗಳು"],
  },
  en: {
    title: "Astro Terminal guide",
    close: "Close",
    languages: "Help language",
    intro: "Type a command in the Terminal command field and press Enter or select Run. Select a shortcut above the results to run it directly. Use ↑ or ↓ to recall an earlier command.",
    sections: ["Birth chart and place", "Saved profiles", "Student practice", "Panchanga and Muhurtha", "Planet positions, Dasha and matching", "Terminal controls"],
  },
};

interface CommandExample {
  command: string;
  text: Record<HelpLanguage, string>;
}

const groups: readonly CommandExample[][] = [
  [
    { command: "chart", text: {
      te: "లోడ్ చేసిన జాతకాన్ని చూపిస్తుంది. జాతకం లోడ్ చేయకపోతే ప్రస్తుత తేదీ, సమయంతో చక్రాన్ని చూపిస్తుంది.",
      kn: "ಲೋಡ್ ಮಾಡಿದ ಜಾತಕವನ್ನು ತೋರಿಸುತ್ತದೆ. ಜಾತಕವನ್ನು ಲೋಡ್ ಮಾಡದಿದ್ದರೆ ಪ್ರಸ್ತುತ ದಿನಾಂಕ ಮತ್ತು ಸಮಯದ ಚಕ್ರವನ್ನು ತೋರಿಸುತ್ತದೆ.",
      en: "Show the loaded profile’s chart, or use the current date and time if no profile is loaded.",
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
      te: "రోజువారీ తిథి, వారం, నక్షత్రం, యోగం, కరణం చూడండి. muhurtha today ద్వారా నేటి ముహూర్త కాలాలను చూడండి.",
      kn: "ದೈನಂದಿನ ತಿಥಿ, ವಾರ, ನಕ್ಷತ್ರ, ಯೋಗ ಮತ್ತು ಕರಣ ನೋಡಿ. ಇಂದಿನ ಮುಹೂರ್ತದ ಅವಧಿಗಳಿಗೆ muhurtha today ಬಳಸಿ.",
      en: "See the day’s Tithi, Vara, Nakshatra, Yoga and Karana. Run muhurtha today to see today’s time windows.",
    } },
    { command: "finder --event marriage --from 2026-11-25 --to 2026-12-31 --city hyderabad", text: {
      te: "ఇచ్చిన తేదీల పరిధిలో పంచాంగ శుద్ధి, వివాహ నియమాలకు సరిపోయే రోజులను వెతకండి. ప్రారంభ, ముగింపు తేదీలు రెండూ లెక్కలోకి వస్తాయి. నగరం ఇవ్వకపోతే placeతో ఎంచుకున్న ప్రదేశం లేదా యాప్ సెట్టింగ్స్‌లోని నగరం వాడుతుంది.",
      kn: "ದಿನಾಂಕಗಳ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ಪಂಚಾಂಗ ಶುದ್ಧಿ ಮತ್ತು ವಿವಾಹ ನಿಯಮಗಳಿಗೆ ಹೊಂದುವ ದಿನಗಳನ್ನು ಹುಡುಕಿ. ಆರಂಭ ಮತ್ತು ಅಂತ್ಯದ ಎರಡೂ ದಿನಾಂಕಗಳು ಸೇರಿವೆ. ನಗರ ನೀಡದಿದ್ದರೆ place ಮೂಲಕ ಆಯ್ದ ಸ್ಥಳ ಅಥವಾ ಆ್ಯಪ್ ಸೆಟ್ಟಿಂಗ್ಸ್‌ನ ನಗರ ಬಳಸುತ್ತದೆ.",
      en: "Search both endpoints and the days between them for Panchanga Shuddhi and marriage conditions. Without an explicit city, the calendar commands use the selected place or the app’s default city.",
    } },
  ],
  [
    { command: "planets 2026-11-25 12:00", text: {
      te: "ఇచ్చిన భారతీయ ప్రామాణిక సమయానికి గ్రహాల రాశులు, డిగ్రీలు, వక్రగతి చూడండి.",
      kn: "ನೀಡಿದ ಭಾರತೀಯ ಪ್ರಮಾಣಿತ ಸಮಯಕ್ಕೆ ಗ್ರಹಗಳ ರಾಶಿ, ಅಂಶ ಮತ್ತು ವಕ್ರಗತಿ ನೋಡಿ.",
      en: "See Graha positions, Rashi degrees and retrograde status at the given Indian Standard Time.",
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
