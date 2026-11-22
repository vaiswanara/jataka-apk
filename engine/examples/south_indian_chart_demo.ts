import {
  calculate_houses,
  calculate_planets,
  calculate_vimshottari,
  p_julday,
} from "../lib/panchangam.js";

// Sample Birth Details:
// Date: 1995 August 15, Time: 10:30 AM IST (05:00 UTC)
// Location: Hyderabad (17.3850° N, 78.4867° E)
const birthYear = 1995;
const birthMonth = 8;
const birthDay = 15;
const birthHourUTC = 5.0; // 10:30 AM IST is 5:00 AM UTC
const lat = 17.3850;
const lon = 78.4867;

const birthDate = new Date(
  Date.UTC(birthYear, birthMonth - 1, birthDay, 5, 0, 0),
);
const birthTimeMs = birthDate.getTime();
const currentTimeMs = Date.now();

// 1. Calculate Julian Day (Lahiri Ayanamsha = 1)
const jd = p_julday(birthYear, birthMonth, birthDay, birthHourUTC, 1);

// 2. Calculate Lagna (Ascendant) & Houses
const houses = calculate_houses(jd, lat, lon, "W", 1);
const ascendantLong = houses.ascendant;

// 3. Calculate Planetary Positions
interface PlanetData {
  name: string;
  longitude: number;
  dignity: string;
}
const planets = calculate_planets(jd, 1) as unknown as PlanetData[];

// Find Moon for Vimshottari Dasha
const moon = planets.find((p) => p.name.toLowerCase() === "moon");
const moonLong = moon ? moon.longitude : 0;

// 4. Calculate Vimshottari Dasha
const dasha = calculate_vimshottari(moonLong, birthTimeMs, currentTimeMs);

// 5. Map Planets to Rasis (0 = Mesha, 1 = Vrishabha, ..., 11 = Meena)
const rasiNames = [
  "Mesha (Aries)",
  "Vrishabha (Taurus)",
  "Mithuna (Gemini)",
  "Karka (Cancer)",
  "Simha (Leo)",
  "Kanya (Virgo)",
  "Tula (Libra)",
  "Vrischika (Scorpio)",
  "Dhanus (Sagittarius)",
  "Makara (Capricorn)",
  "Kumbha (Aquarius)",
  "Meena (Pisces)",
];

const rasiContents: string[][] = Array.from({ length: 12 }, () => []);

// Add Lagna
const lagnaRasi = Math.floor(ascendantLong / 30);
rasiContents[lagnaRasi].push(`[LAGNA ${(ascendantLong % 30).toFixed(1)}°]`);

// Add Planets
planets.forEach((p) => {
  const rasi = Math.floor(p.longitude / 30);
  const deg = (p.longitude % 30).toFixed(1);
  rasiContents[rasi].push(`${p.name.slice(0, 4)} ${deg}°`);
});

// Format Box for South Indian Grid
// Signs layout in South Indian Chart:
// [11: Meena  ] [0: Mesha     ] [1: Vrishabha ] [2: Mithuna  ]
// [10: Kumbha ]                                 [3: Karka    ]
// [9:  Makara ]                                 [4: Simha    ]
// [8:  Dhanus ] [7: Vrischika ] [6: Tula      ] [5: Kanya    ]

function formatCell(rasiIndex: number): string {
  const name = rasiNames[rasiIndex].split(" ")[0];
  const items = rasiContents[rasiIndex].join(", ");
  const text = `${name}: ${items || "-"}`;
  return text.padEnd(20).slice(0, 20);
}

console.log(
  "======================================================================",
);
console.log(
  "             SOUTH INDIAN BIRTH CHART (రాశి చక్రం)                     ",
);
console.log(
  "======================================================================",
);
console.log(
  `Birth: ${birthYear}-${birthMonth}-${birthDay} 10:30 AM IST (Hyderabad)`,
);
console.log(
  `Lagna: ${rasiNames[lagnaRasi]} at ${(ascendantLong % 30).toFixed(2)}°`,
);
console.log(
  "----------------------------------------------------------------------",
);
console.log(
  `+--------------------+--------------------+--------------------+--------------------+`,
);
console.log(
  `|${formatCell(11)}|${formatCell(0)}|${formatCell(1)}|${formatCell(2)}|`,
);
console.log(
  `+--------------------+--------------------+--------------------+--------------------+`,
);
console.log(
  `|${formatCell(10)}|                    |                    |${
    formatCell(3)
  }|`,
);
console.log(
  `|                    |     SOUTH INDIAN   |     BIRTH CHART    |                    |`,
);
console.log(
  `+--------------------+                    |                    +--------------------+`,
);
console.log(
  `|${formatCell(9)}|    (రాశి చక్రం)   |                    |${formatCell(4)}|`,
);
console.log(
  `+--------------------+--------------------+--------------------+--------------------+`,
);
console.log(
  `|${formatCell(8)}|${formatCell(7)}|${formatCell(6)}|${formatCell(5)}|`,
);
console.log(
  `+--------------------+--------------------+--------------------+--------------------+`,
);

console.log(
  "\n======================================================================",
);
console.log(
  "             VIMSHOTTARI DASHA (వింశోత్తరి దశ)                        ",
);
console.log(
  "======================================================================",
);
console.log(
  `Janma Nakshatra: ${dasha.nakshatra_name} (Pada ${dasha.nakshatra_pada})`,
);
console.log(
  `Current Dasha  : ${dasha.mahadasha} - ${dasha.antardasha} - ${dasha.pratyantardasha}`,
);
console.log(
  `Mahadasha Ends : ${new Date(dasha.mahadasha_end_date).toLocaleDateString()}`,
);
console.log(
  `Antardasha Ends: ${
    new Date(dasha.antardasha_end_date).toLocaleDateString()
  }`,
);
console.log(
  `Pratyantar Ends: ${
    new Date(dasha.pratyantardasha_end_date).toLocaleDateString()
  }`,
);
console.log(
  "======================================================================\n",
);
