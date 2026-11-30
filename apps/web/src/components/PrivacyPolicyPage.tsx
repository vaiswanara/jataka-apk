import { useState, type ReactNode } from "react";
import { type AppPageId } from "./Sidebar";
import "../styles/privacyPolicy.css";

interface PrivacyPolicyPageProps {
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSidebar?: () => void;
  onNavigatePage?: (page: AppPageId) => void;
}

type LanguageKey = "en" | "te" | "kn";

interface PrivacyBadge {
  icon: string;
  text: string;
}

interface PrivacySection {
  id: string;
  iconType: "blue" | "green" | "amber" | "purple" | "rose" | "emerald";
  title: string;
  content: ReactNode;
}

interface PrivacyContent {
  headerTitle: string;
  headerSubtitle: string;
  calloutTitle: string;
  calloutText: ReactNode;
  badges: PrivacyBadge[];
  sections: PrivacySection[];
}

const PRIVACY_DATA: Record<LanguageKey, PrivacyContent> = {
  en: {
    headerTitle: "Privacy Policy",
    headerSubtitle: "Sacred Astrological Privacy • 100% Client-Side • Absolute Zero Data Collection",
    calloutTitle: "Our Foundational Guarantee",
    calloutText: (
      <>
        <strong>e-Jataka</strong> is engineered from the ground up to respect your sacred personal privacy.{" "}
        <strong>Zero bytes</strong> of your birth details, names, coordinates, or horoscopes are ever transmitted
        to any remote cloud server, database, or third party. Everything runs <strong>100% locally</strong> inside
        your own device browser.
      </>
    ),
    badges: [
      { icon: "🛡️", text: "100% Client-Side" },
      { icon: "🌐", text: "Zero Remote Servers" },
      { icon: "💾", text: "Local Storage Only" },
      { icon: "🚫", text: "No Ads or Trackers" },
      { icon: "📴", text: "100% Offline Ready" },
    ],
    sections: [
      {
        id: "core-principle",
        iconType: "blue",
        title: "1. Core Philosophy: Privacy as Dharma",
        content: (
          <>
            <p>
              In Vedic tradition, personal birth details (Janma Nakshatra, Janma Lagna, planetary degrees) are sacred
              and intimate. Modern web apps frequently monetize user data through analytics, advertisements, and remote
              logging.
            </p>
            <p>
              <strong>e-Jataka strictly rejects this model.</strong> We operate with a clear principle: what happens
              in your browser stays on your device. We have no user accounts, no sign-in requirements, and no tracking
              mechanisms.
            </p>
          </>
        ),
      },
      {
        id: "zero-collection",
        iconType: "green",
        title: "2. Zero Personal Data Collection",
        content: (
          <>
            <p>
              When you enter details to generate a Horoscope (Jataka), Ashtakuta Marriage Compatibility, Daily Panchangam,
              or Astro Clock ephemeris:
            </p>
            <ul className="privacy-bullet-list">
              <li><strong>Name & Gender:</strong> Kept in browser memory for rendering chart titles and print reports.</li>
              <li><strong>Date & Time of Birth:</strong> Used solely by the local Swiss Ephemeris engine to calculate Julian Day and planetary positions.</li>
              <li><strong>Birth Location & Coordinates:</strong> Converted locally into latitude, longitude, and timezone offset; never sent to any geocoding API or tracker.</li>
              <li><strong>Horoscope Outputs:</strong> Planetary charts, dasha timelines, Ashtakavarga, and compatibility scores exist only in your device's memory.</li>
            </ul>
          </>
        ),
      },
      {
        id: "local-storage",
        iconType: "amber",
        title: "3. Local Browser Storage & Complete User Control",
        content: (
          <>
            <p>
              Any profiles you save (such as Saved Birth Charts or Bookmarked Matching Pairs) and application preferences
              (such as Ayanamsha selection, Default City, and Dark/Light theme) are saved exclusively to your browser's{" "}
              <code>localStorage</code>.
            </p>
            <p>
              You maintain total, sovereign control over this data:
            </p>
            <ul className="privacy-bullet-list">
              <li><strong>Export Backup:</strong> You can export all saved profiles into an encrypted/clear JSON file at any time from the Settings page.</li>
              <li><strong>Import Restore:</strong> Restore your profiles on any device by uploading your JSON backup.</li>
              <li><strong>Delete All:</strong> You can wipe all stored data instantly by clearing your browser cache or clicking "Reset" in Settings.</li>
            </ul>
          </>
        ),
      },
      {
        id: "wasm-engine",
        iconType: "purple",
        title: "4. Autonomous WebAssembly (WASM) Calculation Engine",
        content: (
          <>
            <p>
              Unlike conventional astrological websites that send your birth details to a remote calculation API server,{" "}
              <strong>e-Jataka embeds the full Swiss Ephemeris engine compiled directly into WebAssembly (WASM)</strong>.
            </p>
            <p>
              All planetary algorithms, sidereal conversions, house cusps, combustion, and planetary strengths execute
              locally on your machine’s processor at native C-level speed.
            </p>
          </>
        ),
      },
      {
        id: "no-trackers",
        iconType: "rose",
        title: "5. No Third-Party Trackers, Analytics, or Cookies",
        content: (
          <>
            <p>
              e-Jataka is completely devoid of surveillance technologies:
            </p>
            <ul className="privacy-bullet-list">
              <li><strong>No Google Analytics or Meta Pixel:</strong> We do not track pageviews, user sessions, or behavioral metrics.</li>
              <li><strong>No Third-Party Cookies:</strong> We do not set advertising or cross-site tracking cookies.</li>
              <li><strong>No Ad Networks:</strong> There are no commercial advertisements, sponsored placements, or affiliate trackers.</li>
            </ul>
          </>
        ),
      },
      {
        id: "offline-pwa",
        iconType: "emerald",
        title: "6. Offline First & Progressive Web App (PWA)",
        content: (
          <>
            <p>
              e-Jataka features a modern Service Worker that caches the application assets. Once downloaded, you can disconnect
              from the internet completely, switch your device to Airplane Mode, and calculate complete horoscopes and
              Panchanga with full precision.
            </p>
            <p>
              You can install e-Jataka directly onto your Android, iOS, Windows, or Mac home screen as a standalone offline application.
            </p>
          </>
        ),
      },
      {
        id: "google-drive-sync",
        iconType: "blue",
        title: "7. Optional Google Drive Cloud Sync (Zero-Server)",
        content: (
          <>
            <p>
              If you choose to enable <strong>Cloud Sync (Google Drive)</strong> in Settings to synchronize your saved
              profiles, Matrimony Books, and preferences across your devices:
            </p>
            <ul className="privacy-bullet-list">
              <li>
                <strong>Restricted Scope (<code>drive.appdata</code>):</strong> e-Jataka only requests access to its own
                hidden Application Data folder (<code>appDataFolder</code>) in your personal Google Drive and your email
                address (<code>userinfo.email</code>) to display the connected account.
              </li>
              <li>
                <strong>No Access to Other Drive Files:</strong> e-Jataka cannot see, read, modify, or delete any of your
                other Google Drive files or folders.
              </li>
              <li>
                <strong>Direct Browser-to-Drive Transfer:</strong> Sync happens directly between your browser and your
                Google Drive. No intermediary server ever receives or stores your data.
              </li>
              <li>
                <strong>Limited Use &amp; Full Control:</strong> Google user data is used solely to provide cross-device
                backup and sync for you, and you can sign out or delete the hidden app data anytime from Settings or
                Google Drive → Manage Apps.
              </li>
            </ul>
          </>
        ),
      },
    ],
  },

  te: {
    headerTitle: "గోప్యతా విధానం",
    headerSubtitle: "పవిత్రమైన జ్యోతిష గోప్యత • 100% క్లయింట్-సైడ్ • సంపూర్ణ శూన్య డేటా సేకరణ",
    calloutTitle: "మా ప్రాథమిక మరియు శాశ్వత హామీ",
    calloutText: (
      <>
        <strong>e-Jataka</strong> మీ పవిత్రమైన వ్యక్తిగత గోప్యతను గౌరవించే ధార్మిక పునాదిపై నిర్మించబడింది.{" "}
        మీరు నమోదు చేసే పుట్టిన తేదీ, సమయం, జన్మ స్థలం లేదా జాతక వివరాల నుండి <strong>ఒక్క బైట్ డేటా కూడా</strong> ఏ
        క్లౌడ్ సర్వర్‌కు గానీ, డేటాబేస్‌కు గానీ లేదా ఇతర సంస్థలకు గానీ ఎప్పటికీ పంపబడదు. ప్రతి గణన మీ పరికరంలోని
        బ్రౌజర్‌లోనే <strong>100% స్థానికంగా (Locally)</strong> మాత్రమే జరుగుతుంది.
      </>
    ),
    badges: [
      { icon: "🛡️", text: "100% క్లయింట్-సైడ్" },
      { icon: "🌐", text: "రిమోట్ సర్వర్లు లేవు" },
      { icon: "💾", text: "లోకల్ స్టోరేజ్ మాత్రమే" },
      { icon: "🚫", text: "ట్రాకర్లు లేదా ప్రకటనలు లేవు" },
      { icon: "📴", text: "100% ఆఫ్‌లైన్ వర్కింగ్" },
    ],
    sections: [
      {
        id: "core-principle",
        iconType: "blue",
        title: "1. మా మూల సిద్ధాంతం: గోప్యత ఒక ధర్మం",
        content: (
          <>
            <p>
              భారతీయ వైదిక సాంప్రదాయంలో ఒక వ్యక్తి యొక్క జన్మ నక్షత్రం, జన్మ లగ్నం మరియు గ్రహ స్థితులు ఎంతో పవిత్రమైనవి
              మరియు వ్యక్తిగతమైనవి. నేటి ఆధునిక వెబ్‌సైట్లు మరియు యాప్‌లు వినియోగదారుల డేటాను సర్వర్లలో సేకరించి,
              ప్రకటనల ద్వారా లేదా అనలిటిక్స్ ద్వారా వ్యాపార ప్రయోజనాలకు వాడుకుంటున్నాయి.
            </p>
            <p>
              <strong>e-Jataka ఈ వ్యాపార ధోరణిని సంపూర్ణంగా తిరస్కరిస్తుంది.</strong> మీ బ్రౌజర్‌లో మీరు చూసేది మీ ఫోన్
              లేదా కంప్యూటర్‌కే పరిమితం. మా వద్ద యూజర్ ఖాతాలు లేవు, లాగిన్ అవసరం లేదు, ట్రాకింగ్ అస్సలు లేదు.
            </p>
          </>
        ),
      },
      {
        id: "zero-collection",
        iconType: "green",
        title: "2. వ్యక్తిగత సమాచార సేకరణ శూన్యం (Zero Data Collection)",
        content: (
          <>
            <p>
              మీరు జాతకం (Horoscope), వివాహ పొంతన (Ashtakuta Matching), రోజువారీ పంచాంగం లేదా ఆస్ట్రో క్లాక్ కోసం వివరాలు నమోదు చేసినప్పుడు:
            </p>
            <ul className="privacy-bullet-list">
              <li><strong>పేరు మరియు లింగం:</strong> కేవలం చార్ట్ హెడర్ మరియు ప్రింట్ రిపోర్ట్ కోసం బ్రౌజర్ తాత్కాలిక మెమరీలో మాత్రమే ఉంటుంది.</li>
              <li><strong>పుట్టిన తేదీ మరియు సమయం:</strong> జూలియన్ డే మరియు గ్రహాల రేఖాంశాలను లెక్కించడానికి మాత్రమే స్థానిక స్విస్ ఎపిమెరిస్ ఇంజిన్ ఉపయోగిస్తుంది.</li>
              <li><strong>జన్మ స్థలం మరియు అక్షాంశ-రేఖాంశాలు:</strong> మీ డివైజ్‌లోనే లోకల్ డేటాబేస్ నుండి అక్షాంశాలు తీసుకోబడతాయి; బయటి సర్వర్లకు ఎక్కడికీ పంపబడవు.</li>
              <li><strong>జాతక ఫలితాలు & చక్రాలు:</strong> రాశి, నవాంశ, దశా-భుక్తులు, అష్టకవర్గ వివరాలన్నీ మీ స్క్రీన్‌పై మాత్రమే రూపొందించబడతాయి.</li>
            </ul>
          </>
        ),
      },
      {
        id: "local-storage",
        iconType: "amber",
        title: "3. లోకల్ బ్రౌజర్ నిల్వ & మీ సంపూర్ణ నియంత్రణ",
        content: (
          <>
            <p>
              మీరు సేవ్ చేసుకునే జాతక ప్రొఫైల్స్, ఇష్టమైన జాబితాలు మరియు డిఫాల్ట్ సెట్టింగులు (అయనాంశ ఎంపిక, డిఫాల్ట్ నగరం,
              లైట్/డార్క్ థీమ్) కేవలం మీ బ్రౌజర్ యొక్క <code>localStorage</code> లో మాత్రమే భద్రపరచబడతాయి.
            </p>
            <p>
              మీ డేటాపై మీకు పూర్తి హక్కు మరియు స్వేచ్ఛ ఉంటుంది:
            </p>
            <ul className="privacy-bullet-list">
              <li><strong>బ్యాకప్ ఎగుమతి:</strong> Settings పేజీ నుండి మీ డేటాను ఎప్పుడైనా JSON ఫైల్‌గా డౌన్‌లోడ్ చేసుకుని భద్రపరుచుకోవచ్చు.</li>
              <li><strong>పునరుద్ధరణ (Restore):</strong> ఆ JSON ఫైల్‌ను వేరొక ఫోన్ లేదా కంప్యూటర్‌లో అప్‌లోడ్ చేసి క్షణాల్లో రీస్టోర్ చేసుకోవచ్చు.</li>
              <li><strong>పూర్తిగా తొలగించడం:</strong> మీ బ్రౌజర్ డేటాను క్లియర్ చేయడం ద్వారా లేదా Settings లోని Reset బటన్ నొక్కడం ద్వారా డేటాను పూర్తిగా తుడిచివేయవచ్చు.</li>
            </ul>
          </>
        ),
      },
      {
        id: "wasm-engine",
        iconType: "purple",
        title: "4. స్వతంత్ర WebAssembly ఎపిమెరిస్ ఇంజిన్",
        content: (
          <>
            <p>
              సాధారణ జ్యోతిష వెబ్‌సైట్లలా కాకుండా, <strong>e-Jataka యాప్ తన పూర్తి స్విస్ ఎపిమెరిస్ ఇంజిన్‌ను బ్రౌజర్‌లోనే WebAssembly (WASM) సాంకేతికతతో స్వయంగా రన్ చేస్తుంది</strong>.
            </p>
            <p>
              అన్ని గ్రహ స్థితులు, వక్రగతులు, భావాలు, అష్టకవర్గ బిందువులు మరియు ముహూర్తాల గణన మీ డివైస్ ప్రాసెసర్‌లోనే అత్యంత వేగంగా, ఇంటర్నెట్ అవసరం లేకుండానే లెక్కించబడతాయి.
            </p>
          </>
        ),
      },
      {
        id: "no-trackers",
        iconType: "rose",
        title: "5. ట్రాకర్లు, అనలిటిక్స్ లేదా ప్రకటనలు శూన్యం",
        content: (
          <>
            <p>
              e-Jataka ఎటువంటి నిఘా లేదా వాణిజ్య సాంకేతికతలను ఉపయోగించదు:
            </p>
            <ul className="privacy-bullet-list">
              <li><strong>గూగుల్ అనలిటిక్స్ లేదా మెటా పిక్సెల్ లేదు:</strong> మీ పేజీ వీక్షణలు, వినియోగ సమయం లేదా వ్యక్తిగత ప్రవర్తనను ఎవరూ ట్రాక్ చేయరు.</li>
              <li><strong>ట్రాకింగ్ కుకీలు లేవు:</strong> వాణిజ్య లేదా అడ్వర్టైజింగ్ కుకీలు ఏవీ మీ సిస్టమ్‌లో ఉంచబడవు.</li>
              <li><strong>వాణిజ్య ప్రకటనలు లేవు:</strong> యాప్‌లో ఎలాంటి పాప్-అప్స్, బ్యానర్లు లేదా స్పాన్సర్డ్ లింకులు ఉండవు.</li>
            </ul>
          </>
        ),
      },
      {
        id: "offline-pwa",
        iconType: "emerald",
        title: "6. 100% ఆఫ్‌లైన్ సౌలభ్యం & PWA యాప్",
        content: (
          <>
            <p>
              e-Jataka అత్యాధునిక సర్వీస్ వర్కర్‌తో పనిచేస్తుంది. ఒక్కసారి పేజీ లోడ్ అయిన తర్వాత, మీరు ఇంటర్నెట్ ఆఫ్ చేసినా లేదా
              ఫ్లైట్ మోడ్‌లో ఉన్నా సరే, యాప్ 100% పరిపూర్ణంగా అన్ని గణనలను చేస్తుంది.
            </p>
            <p>
              మీ ఆండ్రాయిడ్, ఐఫోన్ లేదా కంప్యూటర్‌లో "Install App" క్లిక్ చేసి ఒక స్వతంత్ర యాప్‌లా దీన్ని నిరభ్యంతరంగా వాడుకోవచ్చు.
            </p>
          </>
        ),
      },
      {
        id: "google-drive-sync",
        iconType: "blue",
        title: "7. ఐచ్ఛిక Google Drive క్లౌడ్ సింక్ (సర్వర్ లేకుండా)",
        content: (
          <>
            <p>
              మీరు సెట్టింగ్స్‌లో <strong>Cloud Sync (Google Drive)</strong> ఎంచుకుంటే, మీ సేవ్ చేసిన ప్రొఫైల్స్ మరియు సెట్టింగ్స్
              మీ పరికరాల మధ్య సింక్ అవుతాయి:
            </p>
            <ul className="privacy-bullet-list">
              <li>
                <strong>పరిమిత అనుమతి (<code>drive.appdata</code>):</strong> e-Jataka కేవలం మీ Google Drive లోని రహస్య
                యాప్ డేటా ఫోల్డర్‌ను మాత్రమే ఉపయోగిస్తుంది; మీ ఇతర Google Drive ఫైల్స్‌ను ఎప్పటికీ చూడదు.
              </li>
              <li>
                <strong>ప్రత్యక్ష సింక్:</strong> మీ బ్రౌజర్ మరియు మీ Google Drive మధ్య మాత్రమే డేటా బదిలీ జరుగుతుంది — మధ్యలో
                ఎలాంటి థర్డ్-పార్టీ సర్వర్ ఉండదు.
              </li>
              <li>
                <strong>పూర్తి నియంత్రణ:</strong> మీరు ఎప్పుడైనా Sign Out చేయవచ్చు లేదా Google Drive → Manage Apps నుండి యాప్
                డేటాను తొలగించవచ్చు.
              </li>
            </ul>
          </>
        ),
      },
    ],
  },

  kn: {
    headerTitle: "ಗೌಪ್ಯತಾ ನೀತಿ",
    headerSubtitle: "ಪವಿತ್ರ ಜ್ಯೋತಿಷ್ಯ ಗೌಪ್ಯತೆ • 100% ಕ್ಲೈಂಟ್-ಸೈಡ್ • ಸಂಪೂರ್ಣ ಶೂನ್ಯ ಡೇಟಾ ಸಂಗ್ರಹ",
    calloutTitle: "ನಮ್ಮ ಮೂಲಭೂತ ಮತ್ತು ಶಾಶ್ವತ ಭರವಸೆ",
    calloutText: (
      <>
        <strong>e-Jataka</strong> ನಿಮ್ಮ ಪವಿತ್ರ ವೈಯಕ್ತಿಕ ಗೌಪ್ಯತೆಯನ್ನು ರಕ್ಷಿಸುವ ಧಾರ್ಮಿಕ ತತ್ವದ ಮೇಲೆ ನಿರ್ಮಿಸಲಾಗಿದೆ.{" "}
        ನೀವು ನಮೂದಿಸುವ ಜನ್ಮ ದಿನಾಂಕ, ಸಮಯ, ಸ್ಥಳ ಅಥವಾ ಜಾತಕ ವಿವರಗಳಿಂದ <strong>ಒಂದು ಬೈಟ್ ಡೇಟಾ ಕೂಡ</strong> ಯಾವುದೇ ಕ್ಲೌಡ್
        ಸರ್ವರ್‌ಗೆ, ಡೇಟಾಬೇಸ್‌ಗೆ ಅಥವಾ ಮೂರನೇ ವ್ಯಕ್ತಿಗಳಿಗೆ ಎಂದಿಗೂ ರವಾನೆಯಾಗುವುದಿಲ್ಲ. ಪ್ರತಿಯೊಂದು ಲೆಕ್ಕಾಚಾರವು ನಿಮ್ಮ ಸಾಧನದ
        ಬ್ರೌಸರ್‌ನಲ್ಲಿಯೇ <strong>100% ಸ್ಥಳೀಯವಾಗಿ (Locally)</strong> ನಡೆಯುತ್ತದೆ.
      </>
    ),
    badges: [
      { icon: "🛡️", text: "100% ಕ್ಲೈಂಟ್-ಸೈಡ್" },
      { icon: "🌐", text: "ರಿಮೋಟ್ ಸರ್ವರ್‌ಗಳಿಲ್ಲ" },
      { icon: "💾", text: "ಸ್ಥಳೀಯ ಸಂಗ್ರಹಣೆ ಮಾತ್ರ" },
      { icon: "🚫", text: "ಜಾಹೀರಾತು/ಟ್ರ್ಯಾಕರ್ ಇಲ್ಲ" },
      { icon: "📴", text: "100% ಆಫ್‌ಲೈನ್ ಸಿದ್ಧ" },
    ],
    sections: [
      {
        id: "core-principle",
        iconType: "blue",
        title: "1. ನಮ್ಮ ಮೂಲ ತತ್ವ: ಗೌಪ್ಯತೆಯೇ ಧರ್ಮ",
        content: (
          <>
            <p>
              ವೈದಿಕ ಸಂಪ್ರದಾಯದಲ್ಲಿ ಒಬ್ಬ ವ್ಯಕ್ತಿಯ ಜನ್ಮ ನಕ್ಷತ್ರ, ಜನ್ಮ ಲಗ್ನ ಮತ್ತು ಗ್ರಹಗಳ ವಿವರಗಳು ಅತ್ಯಂತ ಪವಿತ್ರ ಮತ್ತು ವೈಯಕ್ತಿಕವಾಗಿವೆ.
              ಇಂದಿನ ಆಧುನಿಕ ವೆಬ್‌ಸೈಟ್‌ಗಳು ಬಳಕೆದಾರರ ಡೇಟಾವನ್ನು ಸರ್ವರ್‌ಗಳಲ್ಲಿ ಸಂಗ್ರಹಿಸಿ ವ್ಯಾಪಾರೀಕರಣಗೊಳಿಸುತ್ತವೆ.
            </p>
            <p>
              <strong>e-Jataka ಈ ಮಾದರಿಯನ್ನು ಸಂಪೂರ್ಣವಾಗಿ ತಿರಸ್ಕರಿಸುತ್ತದೆ.</strong> ನಿಮ್ಮ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ನಡೆಯುವ ಎಲ್ಲವೂ ನಿಮ್ಮ ಸಾಧನದಲ್ಲಿಯೇ
              ಉಳಿಯುತ್ತದೆ. ನಮ್ಮಲ್ಲಿ ಯಾವುದೇ ಬಳಕೆದಾರರ ಖಾತೆಗಳಿಲ್ಲ, ಲಾಗಿನ್ ಅಗತ್ಯವಿಲ್ಲ ಮತ್ತು ಟ್ರ್ಯಾಕಿಂಗ್ ಇಲ್ಲ.
            </p>
          </>
        ),
      },
      {
        id: "zero-collection",
        iconType: "green",
        title: "2. ವೈಯಕ್ತಿಕ ಡೇಟಾ ಸಂಗ್ರಹಣೆ ಶೂನ್ಯ (Zero Data Collection)",
        content: (
          <>
            <p>
              ನೀವು ಜಾತಕ (Horoscope), ವಿವಾಹ ಹೊಂದಾಣಿಕೆ (Ashtakuta Matching), ಪಂಚಾಂಗ ಅಥವಾ ಆಸ್ಟ್ರೋ ಕ್ಲಾಕ್ ವಿವರಗಳನ್ನು ನಮೂದಿಸಿದಾಗ:
            </p>
            <ul className="privacy-bullet-list">
              <li><strong>ಹೆಸರು ಮತ್ತು ಲಿಂಗ:</strong> ಕೇವಲ ಚಾರ್ಟ್ ಶೀರ್ಷಿಕೆ ಮತ್ತು ಮುದ್ರಣ ವರದಿಗಾಗಿ ಬ್ರೌಸರ್‌ನ ತಾತ್ಕಾಲಿಕ ಮೆಮೊರಿಯಲ್ಲಿ ಮಾತ್ರ ಇರುತ್ತದೆ.</li>
              <li><strong>ಜನ್ಮ ದಿನಾಂಕ ಮತ್ತು ಸಮಯ:</strong> ಜೂಲಿಯನ್ ಡೇ ಮತ್ತು ಗ್ರಹಗಳ ರೇಖಾಂಶಗಳನ್ನು ಲೆಕ್ಕಹಾಕಲು ಸ್ಥಳೀಯ ಸ್ವಿಸ್ ಎಫೆಮರಿಸ್ ಎಂಜಿನ್ ಮಾತ್ರ ಬಳಸುತ್ತದೆ.</li>
              <li><strong>ಜನ್ಮ ಸ್ಥಳ ಮತ್ತು ಅಕ್ಷಾಂಶ-ರೇಖಾಂಶ:</strong> ನಿಮ್ಮ ಸಾಧನದಲ್ಲಿರುವ ಸ್ಥಳೀಯ ಡೇಟಾಬೇಸ್‌ನಿಂದಲೇ ತೆಗೆದುಕೊಳ್ಳಲಾಗುತ್ತದೆ; ಯಾವುದೇ ಬಾಹ್ಯ ಸರ್ವರ್‌ಗೆ ಕಳುಹಿಸುವುದಿಲ್ಲ.</li>
              <li><strong>ಜಾತಕ ಫಲಿತಾಂಶಗಳು & ಚಾರ್ಟ್‌ಗಳು:</strong> ರಾಶಿ, ನವಾಂಶ, ದಶಾ-ಭುಕ್ತಿ, ಅಷ್ಟಕವರ್ಗ ವಿವರಗಳೆಲ್ಲವೂ ನಿಮ್ಮ ಪರದೆಯ ಮೇಲೆ ಮಾತ್ರ ಸೃಷ್ಟಿಯಾಗುತ್ತವೆ.</li>
            </ul>
          </>
        ),
      },
      {
        id: "local-storage",
        iconType: "amber",
        title: "3. ಸ್ಥಳೀಯ ಬ್ರೌಸರ್ ಸಂಗ್ರಹಣೆ & ನಿಮ್ಮ ಸಂಪೂರ್ಣ ನಿಯಂತ್ರಣ",
        content: (
          <>
            <p>
              ನೀವು ಉಳಿಸುವ ಜಾತಕ ಪ್ರೊಫೈಲ್‌ಗಳು, ನೆಚ್ಚಿನ ವಿವರಗಳು ಮತ್ತು ಸೆಟ್ಟಿಂಗ್‌ಗಳು (ಅಯನಾಂಶ, ಡೀಫಾಲ್ಟ್ ನಗರ, ಲೈಟ್/ಡಾರ್ಕ್ ಥೀಮ್)
              ಕೇವಲ ನಿಮ್ಮ ಬ್ರೌಸರ್‌ನ <code>localStorage</code> ನಲ್ಲಿ ಮಾತ್ರ ಸಂಗ್ರಹವಾಗುತ್ತವೆ.
            </p>
            <p>
              ನಿಮ್ಮ ಡೇಟಾದ ಮೇಲೆ ನಿಮಗೆ ಸಂಪೂರ್ಣ ಸ್ವಾತಂತ್ರ್ಯವಿದೆ:
            </p>
            <ul className="privacy-bullet-list">
              <li><strong>ಬ್ಯಾಕಪ್ ರಫ್ತು (Export):</strong> Settings ಪುಟದಿಂದ ನಿಮ್ಮ ಡೇಟಾವನ್ನು ಯಾವಾಗ ಬೇಕಾದರೂ JSON ಫೈಲ್ ಆಗಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿಕೊಳ್ಳಬಹುದು.</li>
              <li><strong>ಮರುಸ್ಥಾಪನೆ (Restore):</strong> ಆ JSON ಫೈಲ್ ಅನ್ನು ಯಾವುದೇ ಸಾಧನದಲ್ಲಿ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಕ್ಷಣಾರ್ಧದಲ್ಲಿ ಮರುಸ್ಥಾಪಿಸಬಹುದು.</li>
              <li><strong>ಸಂಪೂರ್ಣವಾಗಿ ಅಳಿಸುವುದು:</strong> ಬ್ರೌಸರ್ ಸಂಗ್ರಹವನ್ನು ತೆರವುಗೊಳಿಸುವ ಮೂಲಕ ಅಥವಾ Settings ನಲ್ಲಿ Reset ಕ್ಲಿಕ್ ಮಾಡುವ ಮೂಲಕ ಎಲ್ಲವನ್ನೂ ಅಳಿಸಬಹುದು.</li>
            </ul>
          </>
        ),
      },
      {
        id: "wasm-engine",
        iconType: "purple",
        title: "4. ಸ್ವತಂತ್ರ WebAssembly ಎಫೆಮರಿಸ್ ಎಂಜಿನ್",
        content: (
          <>
            <p>
              ಸಾಮಾನ್ಯ ಜ್ಯೋತಿಷ್ಯ ಸೈಟ್‌ಗಳಿಗಿಂತ ಭಿನ್ನವಾಗಿ, <strong>e-Jataka ಸಂಪೂರ್ಣ ಸ್ವಿಸ್ ಎಫೆಮರಿಸ್ ಎಂಜಿನ್ ಅನ್ನು WebAssembly (WASM) ತಂತ್ರಜ್ಞಾನದೊಂದಿಗೆ ನೇರವಾಗಿ ನಿಮ್ಮ ಬ್ರೌಸರ್‌ನಲ್ಲಿಯೇ ರನ್ ಮಾಡುತ್ತದೆ</strong>.
            </p>
            <p>
              ಎಲ್ಲಾ ಗ್ರಹಗಳ ಸ್ಥಿತಿ, ವಕ್ರಗತಿ, ಅಷ್ಟಕವರ್ಗ ಬಿಂದುಗಳು ಮತ್ತು ಮುಹೂರ್ತಗಳ ಲೆಕ್ಕಾಚಾರಗಳು ನಿಮ್ಮ ಸಾಧನದ ಪ್ರೊಸೆಸರ್‌ನಲ್ಲಿಯೇ ಯಾವುದೇ ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕವಿಲ್ಲದೆ ಮಿಂಚಿನ ವೇಗದಲ್ಲಿ ನಡೆಯುತ್ತವೆ.
            </p>
          </>
        ),
      },
      {
        id: "no-trackers",
        iconType: "rose",
        title: "5. ಯಾವುದೇ ಟ್ರ್ಯಾಕರ್‌ಗಳು, ಅನಾಲಿಟಿಕ್ಸ್ ಅಥವಾ ಜಾಹೀರಾತುಗಳಿಲ್ಲ",
        content: (
          <>
            <p>
              e-Jataka ಯಾವುದೇ ರೀತಿಯ ಕಣ್ಗಾವಲು ತಂತ್ರಜ್ಞಾನವನ್ನು ಹೊಂದಿಲ್ಲ:
            </p>
            <ul className="privacy-bullet-list">
              <li><strong>ಗೂಗಲ್ ಅನಾಲಿಟಿಕ್ಸ್ ಅಥವಾ ಮೆಟಾ ಪಿಕ್ಸೆಲ್ ಇಲ್ಲ:</strong> ನಿಮ್ಮ ಬಳಕೆ ಅಥವಾ ವೈಯಕ್ತಿಕ ನಡವಳಿಕೆಯನ್ನು ಯಾರೂ ಟ್ರ್ಯಾಕ್ ಮಾಡುವುದಿಲ್ಲ.</li>
              <li><strong>ಟ್ರ್ಯಾಕಿಂಗ್ ಕುಕೀಗಳಿಲ್ಲ:</strong> ಯಾವುದೇ ಜಾಹೀರಾತು ಅಥವಾ ಕ್ರಾಸ್-ಸೈಟ್ ಕುಕೀಗಳನ್ನು ಇರಿಸಲಾಗುವುದಿಲ್ಲ.</li>
              <li><strong>ವಾಣಿಜ್ಯ ಜಾಹೀರಾತುಗಳಿಲ್ಲ:</strong> ಯಾವುದೇ ಪಾಪ್-ಅಪ್‌ಗಳು ಅಥವಾ ಪ್ರಾಯೋಜಿತ ಲಿಂಕ್‌ಗಳು ಇರುವುದಿಲ್ಲ.</li>
            </ul>
          </>
        ),
      },
      {
        id: "offline-pwa",
        iconType: "emerald",
        title: "6. 100% ಆಫ್‌ಲೈನ್ ಸೌಲಭ್ಯ & PWA ಅಪ್ಲಿಕೇಶನ್",
        content: (
          <>
            <p>
              e-Jataka ಆಧುನಿಕ ಸರ್ವಿಸ್ ವರ್ಕರ್‌ನೊಂದಿಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ. ಒಮ್ಮೆ ಪುಟ ಲೋಡ್ ಆದ ನಂತರ, ಇಂಟರ್ನೆಟ್ ಇಲ್ಲದಿದ್ದರೂ ಅಥವಾ
              ಏರ್‌ಪ್ಲೇನ್ ಮೋಡ್‌ನಲ್ಲಿದ್ದರೂ ಅಪ್ಲಿಕೇಶನ್ ಸಂಪೂರ್ಣವಾಗಿ ಎಲ್ಲಾ ಲೆಕ್ಕಾಚಾರಗಳನ್ನು ಮಾಡುತ್ತದೆ.
            </p>
            <p>
              ನಿಮ್ಮ ಆಂಡ್ರಾಯ್ಡ್, ಐಫೋನ್ ಅಥವಾ ಕಂಪ್ಯೂಟರ್‌ನಲ್ಲಿ "Install App" ಕ್ಲಿಕ್ ಮಾಡಿ ಪ್ರತ್ಯೇಕ ಆ್ಯಪ್ ಆಗಿ ಬಳಸಬಹುದು.
            </p>
          </>
        ),
      },
      {
        id: "google-drive-sync",
        iconType: "blue",
        title: "7. ಐಚ್ಛಿಕ Google Drive ಕ್ಲೌಡ್ ಸಿಂಕ್ (ಸರ್ವರ್ ರಹಿತ)",
        content: (
          <>
            <p>
              ನೀವು ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ <strong>Cloud Sync (Google Drive)</strong> ಅನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಿದರೆ, ನಿಮ್ಮ ಪ್ರೊಫೈಲ್‌ಗಳು ಮತ್ತು
              ಸೆಟ್ಟಿಂಗ್‌ಗಳು ನಿಮ್ಮ ಸಾಧನಗಳ ನಡುವೆ ಸಿಂಕ್ ಆಗುತ್ತವೆ:
            </p>
            <ul className="privacy-bullet-list">
              <li>
                <strong>ಸೀಮಿತ ಅನುಮತಿ (<code>drive.appdata</code>):</strong> e-Jataka ನಿಮ್ಮ Google Drive ನ ಗುಪ್ತ
                <code>appDataFolder</code> ಅನ್ನು ಮಾತ್ರ ಬಳಸುತ್ತದೆ; ನಿಮ್ಮ ಇತರ Drive ಫೈಲ್‌ಗಳನ್ನು ಪ್ರವೇಶಿಸುವುದಿಲ್ಲ.
              </li>
              <li>
                <strong>ನೇರ ವರ್ಗಾವಣೆ:</strong> ಡೇಟಾ ನಿಮ್ಮ ಬ್ರೌಸರ್ ಮತ್ತು Google Drive ನಡುವೆ ನೇರವಾಗಿ ಸಿಂಕ್ ಆಗುತ್ತದೆ — ಯಾವುದೇ
                ಮಧ್ಯವರ್ತಿ ಸರ್ವರ್ ಇರುವುದಿಲ್ಲ.
              </li>
              <li>
                <strong>ಸಂಪೂರ್ಣ ನಿಯಂತ್ರಣ:</strong> ನೀವು ಯಾವಾಗ ಬೇಕಾದರೂ Sign Out ಮಾಡಬಹುದು ಅಥವಾ Google Drive → Manage Apps
                ಮೂಲಕ ಆ್ಯಪ್ ಡೇಟಾವನ್ನು ಅಳಿಸಬಹುದು.
              </li>
            </ul>
          </>
        ),
      },
    ],
  },
};

export default function PrivacyPolicyPage({
  theme = "light",
}: PrivacyPolicyPageProps) {
  const [lang, setLang] = useState<LanguageKey>("en"); // default to English

  const data = PRIVACY_DATA[lang];

  const handleLanguageChange = (newLang: LanguageKey) => {
    setLang(newLang);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className={`privacy-page-wrapper ${theme}`}>
      {/* Top Application Navigation */}
      <header className="jataka-top-nav">
        <div className="nav-brand">
          <div className="brand-logo-wrap">
            <img src="./logo.png" alt="e-Jataka Logo" className="brand-logo-img" />
          </div>
          <div>
            <h1 className="brand-title">e-Jataka</h1>
            <p className="brand-subtitle">Privacy Policy · 100% Client-Side</p>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="privacy-page-main">
        {/* Top Control Bar with Language Switcher */}
        <div className="privacy-top-bar">
          <div className="privacy-lang-selector" role="tablist" aria-label="Privacy Policy Language">
            <button
              type="button"
              role="tab"
              aria-selected={lang === "en"}
              className={`privacy-lang-btn ${lang === "en" ? "active" : ""}`}
              onClick={() => handleLanguageChange("en")}
            >
              English
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={lang === "kn"}
              className={`privacy-lang-btn ${lang === "kn" ? "active" : ""}`}
              onClick={() => handleLanguageChange("kn")}
            >
              ಕನ್ನಡ
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={lang === "te"}
              className={`privacy-lang-btn ${lang === "te" ? "active" : ""}`}
              onClick={() => handleLanguageChange("te")}
            >
              తెలుగు
            </button>
          </div>
        </div>

        {/* Main Content Card */}
        <article className="privacy-card">
          {/* Header Banner */}
          <div className="privacy-header-banner">
            <div className="privacy-shield-bubble" aria-hidden="true">
              <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>
            <h2 className="privacy-title">{data.headerTitle}</h2>
            <p className="privacy-subtitle">{data.headerSubtitle}</p>

            {/* 5 Core Trust Highlight Badges */}
            <div className="privacy-highlights-grid">
              {data.badges.map((b, i) => (
                <div key={i} className="privacy-badge-pill">
                  <span className="privacy-badge-icon" aria-hidden="true">{b.icon}</span>
                  <span>{b.text}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Primary Guarantee Callout */}
          <div className="privacy-callout-box">
            <div className="privacy-callout-icon" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
            </div>
            <p className="privacy-callout-text">{data.calloutText}</p>
          </div>

          {/* Detailed Sections */}
          <div className="privacy-sections-list">
            {data.sections.map((sec) => (
              <section key={sec.id} className="privacy-section-card" aria-labelledby={`sec-${sec.id}`}>
                <h3 id={`sec-${sec.id}`} className="privacy-section-header">
                  <div className={`privacy-section-icon icon-${sec.iconType}`} aria-hidden="true">
                    {sec.iconType === "blue" && (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                        <path d="M2 12h20" />
                      </svg>
                    )}
                    {sec.iconType === "green" && (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        <line x1="12" y1="8" x2="12" y2="12" />
                        <line x1="12" y1="16" x2="12.01" y2="16" />
                      </svg>
                    )}
                    {sec.iconType === "amber" && (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <ellipse cx="12" cy="5" rx="9" ry="3" />
                        <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
                        <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
                      </svg>
                    )}
                    {sec.iconType === "purple" && (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="2" width="20" height="8" rx="2" ry="2" />
                        <rect x="2" y="14" width="20" height="8" rx="2" ry="2" />
                        <line x1="6" y1="6" x2="6.01" y2="6" />
                        <line x1="6" y1="18" x2="6.01" y2="18" />
                      </svg>
                    )}
                    {sec.iconType === "rose" && (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    )}
                    {sec.iconType === "emerald" && (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="23 4 23 10 17 10" />
                        <polyline points="1 20 1 14 7 14" />
                        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                      </svg>
                    )}
                  </div>
                  <span>{sec.title}</span>
                </h3>
                <div className="privacy-section-body">{sec.content}</div>
              </section>
            ))}
          </div>
        </article>
      </main>
    </div>
  );
}
