export interface CommandExample {
  cmd: string;
  note: string;
}

export interface CommandSyntaxGuide {
  id: string;
  title: string;
  syntax: string;
  purpose: string;
  howToUse: string[];
  examples: CommandExample[];
  aliases?: string[];
}

export const COMMAND_GUIDES: Record<string, CommandSyntaxGuide> = {
  chart: {
    id: "chart",
    title: "Birth Chart (Janma Kundali)",
    syntax: "chart [YYYY-MM-DD] [HH:mm] [place] [--d1..--d60] [--deg]",
    purpose: "Calculates and displays the Vedic Birth Chart (Rashi D1 or any Divisional/Varga chart D2–D60) along with the running Vimshottari Dasha.",
    howToUse: [
      "Run 'chart' alone to view D1 of the currently loaded profile (or current time if none is loaded).",
      "Add a Varga flag (--d2, --d3, --d4, --d7, --d9, --d10, --d12, --d16, --d20, --d24, --d27, --d30, --d40, --d45, --d60) to switch divisional charts.",
      "Add --deg to display planetary degrees inside each house.",
    ],
    examples: [
      { cmd: "chart", note: "Rashi (D1) of active profile" },
      { cmd: "chart 1990-05-15 10:30 Bengaluru", note: "Custom date, time & place" },
      { cmd: "chart --d9", note: "Navamsha (D9) chart" },
      { cmd: "chart --d10 --deg", note: "Dashamsha (D10) with degrees" },
    ],
    aliases: ["jataka", "kundali", "rasi"],
  },
  tchart: {
    id: "tchart",
    title: "Transit Chart (Gocharam)",
    syntax: "tchart [YYYY-MM-DD] [HH:mm] [place] [--d1..--d60] [--deg]",
    purpose: "Shows planetary positions at a given transit date/time (defaults to right now) and references your loaded natal Lagna & Moon.",
    howToUse: [
      "Run 'tchart' for today's live Gocharam chart.",
      "Pass a future or past date (YYYY-MM-DD) to inspect transits on that day.",
      "Supports Varga flags (--d9, --d10, etc.) and --deg.",
    ],
    examples: [
      { cmd: "tchart", note: "Live transit chart right now" },
      { cmd: "tchart 2027-06-15 09:00", note: "Transit on a specific date" },
      { cmd: "tchart --deg", note: "Live transit with planet degrees" },
    ],
    aliases: ["transit", "gochara"],
  },
  pchart: {
    id: "pchart",
    title: "Prashna Chart (Horary)",
    syntax: "pchart [place] [--d1..--d60] [--deg]",
    purpose: "Casts an instant Prashna (horary) chart for the exact moment a question is asked.",
    howToUse: [
      "Run 'pchart' to cast the Prashna Rashi (D1) for your active place.",
      "Optionally specify a city name or add --d9 / --deg.",
    ],
    examples: [
      { cmd: "pchart", note: "Instant Prashna D1 chart" },
      { cmd: "pchart Hyderabad --deg", note: "Prashna for Hyderabad with degrees" },
    ],
    aliases: ["prashna"],
  },
  load: {
    id: "load",
    title: "Load Saved Birth Profile",
    syntax: "load <number>",
    purpose: "Activates a saved birth profile from your Profiles list and immediately loads its Rashi (D1) chart for analysis.",
    howToUse: [
      "First run 'profiles' to see your numbered list of saved charts.",
      "Then run 'load <number>' (e.g. load 1) to activate that chart for dasha, sav, yogas, where, and if commands.",
    ],
    examples: [
      { cmd: "profiles", note: "List all saved profiles with numbers" },
      { cmd: "load 1", note: "Load profile #1 and show D1 chart" },
    ],
    aliases: ["profile"],
  },
  profiles: {
    id: "profiles",
    title: "List Saved Profiles",
    syntax: "profiles",
    purpose: "Displays all saved birth profiles with their index numbers, birth dates, times, and places.",
    howToUse: [
      "Use the number shown on the left with 'load <number>' or 'match <n1> <n2>'.",
    ],
    examples: [
      { cmd: "profiles", note: "View saved birth profiles" },
    ],
  },
  place: {
    id: "place",
    title: "Set Active Place / City",
    syntax: "place <city-name>",
    purpose: "Sets the default geographic location and timezone used for Panchanga, Transit, Prashna, and new charts.",
    howToUse: [
      "Type 'place <city>' to search and pick a location on the map.",
    ],
    examples: [
      { cmd: "place Hyderabad", note: "Search and select Hyderabad" },
      { cmd: "place Tirupati", note: "Search and select Tirupati" },
    ],
  },
  panchang: {
    id: "panchang",
    title: "Daily Panchangam",
    syntax: "panchang [YYYY-MM-DD] [place]",
    purpose: "Displays Sunrise/Sunset, Vara, Tithi, Nakshatra, Yoga, Karana, Rahu Kalam, Yamagandam, and Abhijit Muhurtha.",
    howToUse: [
      "Run 'panchang' for today's Panchanga at your selected place.",
      "Add a date (YYYY-MM-DD) to check any past or future day.",
    ],
    examples: [
      { cmd: "panchang", note: "Today's Panchangam" },
      { cmd: "panchang 2026-12-25", note: "Panchangam for a specific date" },
    ],
    aliases: ["panchanga"],
  },
  dasha: {
    id: "dasha",
    title: "Vimshottari Dasha",
    syntax: "dasha | MD <Graha> [<AD>] | PD [<MD> <AD>]",
    purpose: "Lists Mahadasha, Antardasha, and Pratyantardasha periods with exact start/end dates for the currently loaded birth chart.",
    howToUse: [
      "Load or calculate a natal chart first ('load 1' or 'chart ...').",
      "Run 'dasha' for Mahadashas, 'MD Sk' for Antardashas, and 'MD Sk Sa' or 'PD Sk Sa' (or 'PD' for current) for Pratyantardashas.",
    ],
    examples: [
      { cmd: "dasha", note: "Show Vimshottari Mahadasha timeline" },
      { cmd: "MD Sk", note: "Show Antardashas in Shukra Mahadasha" },
      { cmd: "MD Sk AD Sa", note: "Show Pratyantardashas in Shukra MD - Shani AD" },
      { cmd: "PD", note: "Show Pratyantardashas of the currently running MD-AD" },
    ],
    aliases: ["vimshottari"],
  },
  sav: {
    id: "sav",
    title: "Sarvashtakavarga (SAV)",
    syntax: "sav",
    purpose: "Shows the 12-house Sarvashtakavarga bindu strength table (total 337 bindus) for the loaded chart.",
    howToUse: [
      "Houses with 28+ bindus are strong; 30+ bindus indicate strong auspicious results during transits.",
    ],
    examples: [
      { cmd: "sav", note: "View 12-rashi SAV bindus" },
    ],
  },
  tara: {
    id: "tara",
    title: "Tarabala & Chandrabala",
    syntax: "tara [YYYY-MM-DD]",
    purpose: "Evaluates daily Tarabala (Janma to Parama Mitra) and Chandrabala relative to the loaded natal Moon Nakshatra.",
    howToUse: [
      "Load a profile first, then run 'tara' to check if today (or a chosen date) is favorable for that native.",
    ],
    examples: [
      { cmd: "tara", note: "Check today's Tarabala & Chandrabala" },
      { cmd: "tara 2026-12-01", note: "Check for a future date" },
    ],
  },
  yogas: {
    id: "yogas",
    title: "Classical Yoga Scanner",
    syntax: "yogas",
    purpose: "Scans the loaded D1 chart for classical Rajayogas, Pancha Mahapurusha Yogas, Parivartana, and Kuja Dosha.",
    howToUse: [
      "Load a birth chart, then run 'yogas' to see detected yogas with explanations.",
    ],
    examples: [
      { cmd: "yogas", note: "Scan active chart for yogas" },
    ],
  },
  where: {
    id: "where",
    title: "Locate Planet or House Lord",
    syntax: "where <planet|lord>  OR  where <formula>",
    purpose: "Finds exact placement of a planet/house lord across D1, Vargas (D2–D60), Transit (T1), and Prashna (P1) — or scans which vargas match a rule.",
    howToUse: [
      "Use planet codes (Su, Mo/Ch, Ma/Ku, Me/Bu, Ju/Gu, Ve/Sk, Sa, Ra, Ke) or house lords (L1..L12).",
      "Or pass a condition formula to scan across all Varga charts.",
    ],
    examples: [
      { cmd: "where Gu", note: "Locate Jupiter across D1, Vargas, T1, P1" },
      { cmd: "where L10", note: "Locate 10th lord across charts" },
      { cmd: "where Ju in 1,4,7,10", note: "Scan which Vargas have Jupiter in Kendra" },
    ],
  },
  if: {
    id: "if",
    title: "Test Astrological Rule Formula",
    syntax: "if <formula>",
    purpose: "Tests a custom Jyotisha rule formula against the currently loaded chart and explains why it PASSES or FAILS.",
    howToUse: [
      "Combine conditions with AND, OR, NOT and parentheses.",
      "Supports placements (Ju in H5), lordships (L9 in H10), aspects, conjunctions, and transits (T.Sa in H8).",
    ],
    examples: [
      { cmd: "if Ju in H6", note: "Check if Jupiter is in 6th house" },
      { cmd: "if L1 conj L9", note: "Check Lagna lord & 9th lord conjunction" },
      { cmd: "if Ma in 1,4,7,8,12", note: "Check Kuja Dosha house placements" },
    ],
  },
  when: {
    id: "when",
    title: "Find Future Transit Dates",
    syntax: "when <formula>",
    purpose: "Searches upcoming transits to find exact date ranges when your rule formula becomes true.",
    howToUse: [
      "Write a transit or natal+transit formula and run 'when <formula>' to find upcoming windows.",
    ],
    examples: [
      { cmd: "when T.Ju in Mesha", note: "When transit Jupiter enters Aries" },
      { cmd: "when T.Sa in H10", note: "When transit Saturn crosses 10th house" },
    ],
  },
  what: {
    id: "what",
    title: "Explain Current Chart Summary",
    syntax: "what [topic]",
    purpose: "Summarizes key astrological indicators (Lagna, Moon, Nakshatra, Dasha, strong houses) for the loaded chart.",
    howToUse: [
      "Run 'what' after loading a chart to get a quick interpretive overview.",
    ],
    examples: [
      { cmd: "what", note: "Quick summary of active chart" },
    ],
  },
  why: {
    id: "why",
    title: "Explain Why (Rule Evaluation)",
    syntax: "why <rule-or-topic>",
    purpose: "Explains the astrological reasoning behind a yoga, dosha, or saved rule (e.g. gurubalam, chandrabalam) on the active chart.",
    howToUse: [
      "Pass a saved rule name or topic to see step-by-step planetary reasoning.",
    ],
    examples: [
      { cmd: "why gurubalam", note: "Check & explain Gurubalam" },
    ],
  },
  match: {
    id: "match",
    title: "Ashtakuta Marriage Matching",
    syntax: "match <groom-num> <bride-num>",
    purpose: "Computes the 36-point Ashtakuta Guna Milan scorecard between two saved profiles.",
    howToUse: [
      "Run 'profiles' to find the profile numbers, then pass Groom # and Bride #.",
    ],
    examples: [
      { cmd: "match 1 2", note: "Match profile #1 (Groom) with #2 (Bride)" },
    ],
    aliases: ["ashta_kuta", "guna"],
  },
  finder: {
    id: "finder",
    title: "Muhurtha Finder",
    syntax: "finder <event-type>",
    purpose: "Scans upcoming dates to find auspicious Muhurtha days for marriage, grihapravesha, travel, business, etc.",
    howToUse: [
      "Specify an event keyword like marriage, travel, business, or grihapravesha.",
    ],
    examples: [
      { cmd: "finder marriage", note: "Find upcoming marriage Muhurthas" },
      { cmd: "finder travel", note: "Find auspicious travel dates" },
    ],
    aliases: ["mf", "find-muhurtha"],
  },
  planets: {
    id: "planets",
    title: "Planetary Degrees Table",
    syntax: "planets",
    purpose: "Prints a detailed table of planetary longitudes, Rashis, Nakshatras, Padas, and Retrograde status.",
    howToUse: [
      "Run 'planets' to view exact astronomical positions for the active chart or current time.",
    ],
    examples: [
      { cmd: "planets", note: "Show full planetary table" },
    ],
    aliases: ["grahas"],
  },
  help: {
    id: "help",
    title: "Terminal Command Reference",
    syntax: "help",
    purpose: "Prints the complete built-in command reference inside the terminal output.",
    howToUse: [
      "Run 'help' anytime to list all supported commands and aliases.",
    ],
    examples: [
      { cmd: "help", note: "Print full command list" },
    ],
  },
  theme: {
    id: "theme",
    title: "Switch Terminal Theme",
    syntax: "theme <classic|light|matrix|amber|cyber>",
    purpose: "Changes the terminal color scheme (including Pure Light mode with dark chart lines).",
    howToUse: [
      "Pass any theme name or change it from Settings.",
    ],
    examples: [
      { cmd: "theme light", note: "Pure white background & dark text" },
      { cmd: "theme classic", note: "Dark navy & gold theme" },
    ],
  },
  clear: {
    id: "clear",
    title: "Clear Output Pane",
    syntax: "clear",
    purpose: "Clears all previous command outputs from the terminal screen (keeps your loaded chart context).",
    howToUse: [
      "Type 'clear' or 'cls' anytime to declutter the output pane.",
    ],
    examples: [
      { cmd: "clear", note: "Clear terminal output" },
    ],
    aliases: ["cls"],
  },
};

export const GUIDE_ALIASES: Record<string, string> = Object.entries(COMMAND_GUIDES).reduce(
  (acc, [key, guide]) => {
    for (const alias of guide.aliases ?? []) {
      acc[alias] = key;
    }
    return acc;
  },
  {} as Record<string, string>,
);
