import { computeVargaPosition, type AshtakavargaData, type ShadbalaPlanetRow } from "../engine/panchangam";
import type { ToolResult, ToolStep } from "../components/ToolCalculationResult";
import { DIVISIONAL_CHARTS, SHORT_RASHI_NAMES, type DetailedPlanetPosition } from "./jataka";

const signOf = (longitude: number) => Math.floor(longitude / 30);
const houseFrom = (target: number, reference: number) => (target - reference + 12) % 12 + 1;
const angle = (value: number) => `${Number(value.toFixed(5))}°`;
const names = SHORT_RASHI_NAMES;

export type ChartToolPosition = { name: string; longitude: number };

const BALADI = ["Bala", "Kumara", "Yuva", "Vriddha", "Mrita"];
// Mirrors the app engine's angular thresholds (direct, retrograde).
const COMBUSTION_LIMITS: Readonly<Record<string, readonly [number, number]>> = {
  Moon: [12, 12], Mars: [17, 17], Mercury: [14, 12], Jupiter: [11, 11], Venus: [10, 8], Saturn: [15, 15],
};
const JAGRAT: Readonly<Record<string, string>> = {
  Exalted: "Jagrat", Moolatrikona: "Jagrat", OwnSign: "Jagrat",
  GreatFriend: "Swapna", Friend: "Swapna", Neutral: "Swapna",
  Enemy: "Sushupti", GreatEnemy: "Sushupti", Debilitated: "Sushupti",
};

export function grahaStateLesson(planet: DetailedPlanetPosition, sun: DetailedPlanetPosition): ToolResult {
  const { name, speed, isRetrograde, isCombust, fullLongitude, degInRasi, rasiIndex } = planet;
  const node = name === "Rahu" || name === "Ketu";
  const motion = speed === undefined ? "Speed unavailable" : isRetrograde ? "Retrograde (Vakra)" : speed > 0 ? "Direct (Margi)" : "Stationary";
  const dailySpeed = speed === undefined ? "Unavailable" : `${speed.toFixed(5)}° / day`;
  const steps: ToolStep[] = [
    { title: "Read the signed longitude speed", calculation: dailySpeed,
      explanation: speed === undefined ? undefined : `Divide by 24 and multiply by 60 to express the same rate: ${(speed * 2.5).toFixed(4)} arcminutes/hour.` },
    { title: "Determine the apparent direction", calculation: motion,
      explanation: node ? "The app uses the mean lunar nodes. The displayed speed describes the modelled nodal motion."
        : "Negative longitudinal speed gives Vakra, positive gives Margi, and zero marks the station itself." },
  ];
  const limits = COMBUSTION_LIMITS[name];
  if (limits) {
    const raw = Math.abs(fullLongitude - sun.fullLongitude);
    const arc = Math.min(raw, 360 - raw);
    const limit = limits[isRetrograde ? 1 : 0];
    steps.push({
      title: "Check combustion (Astangata)",
      calculation: `Shorter arc between ${angle(fullLongitude)} and Sun ${angle(sun.fullLongitude)} = ${angle(arc)}. App threshold ${angle(limit)} → ${isCombust ? "Combust" : "Outside combustion limit"}.`,
      explanation: limits[0] === limits[1] ? "The app uses a strict less-than comparison." : `The app uses ${limits[0]}° when direct and ${limits[1]}° when retrograde. The arc must be strictly below the applicable threshold.`,
    });
  } else {
    steps.push({ title: "Check combustion (Astangata)", calculation: "The app applies its solar-distance rule to the Moon and the five visible planets." });
  }

  if (node) {
    steps.push({ title: "Check Avastha coverage", calculation: "The two Avastha lessons here use the seven classical grahas from Sun to Saturn." });
  } else {
    const part = Math.floor(degInRasi / 6);
    const odd = rasiIndex % 2 === 0;
    const baladi = BALADI[odd ? part : 4 - part];
    const dignity = planet.dignity?.replaceAll(" ", "") ?? "";
    const jagrat = JAGRAT[dignity] ?? "Dignity unavailable";
    steps.push(
      { title: "Find the Baladi Avastha",
        calculation: `${names[rasiIndex]} is sign ${rasiIndex + 1} (${odd ? "odd" : "even"}). Floor(${angle(degInRasi)} ÷ 6°) + 1 = ${part + 1} → ${baladi}.`,
        explanation: `Count the five 6° portions in ${odd ? "forward" : "reverse"} order: ${(odd ? BALADI : [...BALADI].reverse()).join(", ")}.` },
      { title: "Find the Jagratadi Avastha",
        calculation: `${planet.dignity ?? "Unavailable"} in ${names[rasiIndex]} → ${jagrat}`,
        explanation: "The lesson reads the app’s dignity: exalted, own or Moolatrikona gives Jagrat (awake), friend or neutral gives Swapna (dreaming), and enemy or debilitated gives Sushupti (asleep)." },
    );
  }
  return { title: `Graha motion and Avasthas · ${name}`, value: `${motion} · ${dailySpeed}`, steps };
}

export function vargaLesson(varga: number, point: ChartToolPosition): ToolResult {
  const chart = DIVISIONAL_CHARTS.find((item) => item.varga === varga);
  if (!chart) throw new Error("Choose a supported divisional chart.");
  const sign = signOf(point.longitude);
  const within = point.longitude % 30;
  const position = computeVargaPosition(point.longitude, varga);
  const detail = varga === 2
    ? "Engine convention. For example, its first Mesha half is Chandra Hora. The Parashara rule starts Mesha with Surya Hora."
    : varga === 30
      ? "Engine convention. For example, its first 5° of Mesha maps to Vrishabha. The Parashara odd-sign table maps it to Mesha."
      : undefined;
  const steps: ToolStep[] = [
    { title: "Find the degree within the birth Rashi", calculation: `${angle(point.longitude)} − ${angle(sign * 30)} = ${names[sign]} ${angle(within)}` },
  ];

  if (varga === 30) {
    // Degree boundaries of the unequal segments used by the engine.
    const boundaries = sign % 2 === 0 ? [0, 5, 12, 20, 25, 30] : [0, 5, 10, 18, 25, 30];
    const index = boundaries.findIndex((boundary) => within < boundary) - 1;
    steps.push({
      title: "Find the unequal Trimshamsha segment",
      calculation: `${angle(within)} is in segment ${index + 1}: ${angle(boundaries[index])} to ${angle(boundaries[index + 1])}`,
      explanation: `The app’s boundaries for this Rashi are ${boundaries.map(angle).join(", ")}. Include the lower boundary of each segment.`,
    });
  } else {
    const size = 30 / varga;
    const index = Math.floor(within / size);
    const firstSign = computeVargaPosition(sign * 30 + size / 2, varga).rasiIndex;
    const lastSign = computeVargaPosition(sign * 30 + (varga - 0.5) * size, varga).rasiIndex;
    const mapsConsecutively = ![2, 3, 4].includes(varga);
    const sequence = mapsConsecutively
      ? `Count ${index + 1} from ${names[firstSign]}, including the first Rashi. The last segment maps to ${names[lastSign]}.`
      : `Segment map for ${names[sign]}: ${Array.from({length: varga}, (_, part) =>
        `${part + 1} → ${names[computeVargaPosition(sign * 30 + (part + 0.5) * size, varga).rasiIndex]}`).join(" · ")}`;
    steps.push(
      { title: "Divide the 30° Rashi and locate the segment", calculation: `30° ÷ ${varga} = ${angle(size)}. Floor(${angle(within)} ÷ ${angle(size)}) + 1 = ${index + 1}.` },
      { title: "Read the destination Rashi", calculation: sequence, explanation: `Segment ${index + 1} maps to ${names[position.rasiIndex]} using the app’s ${chart.label} rule.` },
    );
  }
  steps.push({ title: "Place this point in the divisional chart", calculation: `${point.name} → ${names[position.rasiIndex]}`,
    explanation: varga === 30 ? "The engine gives a sign placement for D30. This lesson uses its sign result." : `The engine places it at ${angle(position.longitude)} within the destination Rashi.` });
  return { title: `${chart.label} ${chart.name} · ${point.name}`, value: names[position.rasiIndex], detail, steps };
}

export function shadbalaLesson(row: ShadbalaPlanetRow, longitude: number, ascendant: number, speed?: number): ToolResult {
  // Reference degrees and arc formulas used by the current WASM Shadbala engine.
  const exaltation = [10, 33, 298, 165, 95, 357, 200][row.id];
  const direction = [270, 90, 270, 0, 0, 90, 180][row.id];
  const shortestArc = (from: number, to: number) => Math.min(Math.abs(from - to), 360 - Math.abs(from - to));
  const debilitation = (exaltation + 180) % 360;
  const strongestDirection = (ascendant + direction) % 360;
  const uchcha = shortestArc(longitude, debilitation) / 3;
  const directionalArc = shortestArc(longitude, strongestDirection);
  const amounts = [row.sthanaBala, row.digBala, row.kalaBala, row.chestaBala, row.naisargikaBala, row.drikBala];
  return {
    title: `Shadbala · ${row.name}`,
    value: `${row.totalRupas} Rupas · ${row.strengthPercent}% of the app’s benchmark`,
    detail: "Uses the six components currently implemented in the engine.",
    steps: [
      { title: "Sthana Bala", calculation: `Shortest arc from ${angle(debilitation)} to ${angle(longitude)} ÷ 3 = ${uchcha.toFixed(2)} Uchcha Virupas. Add ≈ ${(row.sthanaBala - uchcha).toFixed(2)} Saptavargaja Virupas → ${row.sthanaBala} Virupas.`,
        explanation: "The deepest debilitation point is opposite exaltation. The remaining Sthana strength is the engine’s dignity score from D1, D2, D3, D7, D9, D12 and D30." },
      { title: "Dig Bala", calculation: `Lagna ${angle(ascendant)} + ${angle(direction)} wraps to ${angle(strongestDirection)}. (180° − ${angle(directionalArc)}) ÷ 3 ≈ ${row.digBala} Virupas.`,
        explanation: "Use the shorter arc from the planet to the direction of maximum strength." },
      { title: "Kala Bala", calculation: `${row.kalaBala} Virupas`, explanation: "The current engine uses a fixed placeholder for Kala Bala. It does not yet compute the time-dependent subcomponents." },
      { title: "Chesta Bala", calculation: speed === undefined ? `${row.chestaBala} Virupas` : `${angle(speed)}/day → ${row.chestaBala} Virupas`,
        explanation: "The engine compares the planet’s daily speed with its reference speed. Its simplified rule gives 60 Virupas to retrograde motion." },
      { title: "Naisargika Bala", calculation: `${row.naisargikaBala} Virupas`, explanation: "Each planet has a fixed natural strength." },
      { title: "Drik Bala", calculation: `Net signed aspect strength ÷ 4 → ${row.drikBala} Virupas`,
        explanation: "The engine adds benefic contributions and subtracts malefic contributions before dividing the net by four." },
      { title: "Add the six strengths and convert to Rupas",
        calculation: `${amounts.map((value) => `(${value})`).join(" + ")} ≈ ${row.totalVirupas} Virupas. Divide by 60 ≈ ${row.totalRupas} Rupas.`,
        explanation: "The engine sums before rounding the displayed components." },
      { title: "Compare with the planet’s benchmark", calculation: `${row.totalRupas} ÷ ${row.requiredRupas} × 100 ≈ ${row.strengthPercent}% → ${row.isStrong ? "meets the benchmark" : "below the benchmark"}` },
    ],
  };
}

export function ashtakavargaLesson(data: AshtakavargaData, points: ChartToolPosition[], targetId: number, sign: number): ToolResult {
  const target = data.bav.find(({ planetId }) => planetId === targetId);
  if (!target) throw new Error("Choose a planet for Bhinnashtakavarga.");
  const contributions = [...data.bav.map(({ name }) => name), "Lagna"].map((name, index) => {
    const point = points.find((point) => point.name === name);
    if (!point) throw new Error(`${name} is required for Prastara Ashtakavarga.`);
    const sourceSign = signOf(point.longitude);
    const approvedHouses = target.prastara.slice(index * 12, index * 12 + 12).flatMap((value, column) =>
      value ? [houseFrom(column, sourceSign)] : []).sort((a, b) => a - b);
    return { name, sourceSign, approvedHouses, house: houseFrom(sign, sourceSign), bindu: target.prastara[index * 12 + sign] };
  });
  return {
    title: `Ashtakavarga · ${names[sign]}`,
    value: `${target.name} BAV: ${target.bindus[sign]} · Sarva: ${data.sarvashtakavarga.bindus[sign]} Bindus`,
    steps: [
      ...contributions.map(({ name, sourceSign, house, bindu, approvedHouses }) => ({
        title: `Count from ${name}`,
        calculation: `${names[sourceSign]} → ${names[sign]} is house ${house} → ${bindu} Bindu`,
        explanation: `For ${target.name} BAV, this contributor gives a Bindu in houses ${approvedHouses.join(", ")}.`,
      })),
      { title: "Add the eight contributions for Bhinnashtakavarga", calculation: `${contributions.map(({ bindu }) => bindu).join(" + ")} = ${target.bindus[sign]}` },
      { title: "Add the seven planetary BAV values for Sarvashtakavarga",
        calculation: `${data.bav.map(({ name, bindus }) => `${name} ${bindus[sign]}`).join(" + ")} = ${data.sarvashtakavarga.bindus[sign]}`,
        explanation: "Lagna contributes to each planetary BAV. Sarva here sums the seven planetary BAVs before reductions." },
    ],
  };
}

const KUJA_EXCEPTIONS: Readonly<Record<number, readonly number[]>> = {
  2: [2, 5],
  4: [0, 7],
  7: [3, 9],
  8: [8, 11],
  12: [1, 6],
};

export function kujaLesson(ascendant: number, planets: ChartToolPosition[]): ToolResult {
  const sign = (name: string) => {
    const planet = planets.find((point) => point.name === name);
    if (!planet) throw new Error(`${name} is required for this lesson.`);
    return signOf(planet.longitude);
  };
  const lagna = signOf(ascendant);
  const mars = sign("Mars");
  const moon = sign("Moon");
  const venus = sign("Venus");
  const jupiter = sign("Jupiter");
  const generalRules = [
    { label: "Mars in Simha or Kumbha", applies: mars === 4 || mars === 10 },
    { label: "Mars shares the Moon’s Rashi", applies: mars === moon },
    { label: "Mars shares Jupiter’s Rashi", applies: mars === jupiter },
    { label: "Jupiter or Venus occupies the birth Lagna", applies: lagna === jupiter || lagna === venus },
  ];
  const references = [{ name: "Lagna", sign: lagna }, { name: "Moon", sign: moon }, { name: "Venus", sign: venus }].map((reference) => {
    const house = houseFrom(mars, reference.sign);
    const exceptions = KUJA_EXCEPTIONS[house];
    return { ...reference, house, exceptions, excepted: exceptions?.includes(mars) ?? false };
  });
  const count = references.filter(({ exceptions }) => exceptions).length;
  const generalMatch = generalRules.some(({ applies }) => applies);
  const remaining = generalMatch ? 0 : references.filter(({ exceptions, excepted }) => exceptions && !excepted).length;
  return {
    title: "Kuja Dosham and its exceptions",
    value: `${count} of 3 references match the house rule · ${remaining} after exceptions`,
    detail: "Five-house teaching rule from B. V. Raman’s Muhurtha. Conjunctions are checked by Rashi.",
    steps: [
      { title: "Locate Kuja", calculation: `Mars occupies ${names[mars]}. Check houses 2, 4, 7, 8 and 12 from each reference.` },
      ...references.map(({ name, sign: reference, house, exceptions, excepted }) => ({
        title: `Count from ${name}`,
        calculation: `${names[reference]} → ${names[mars]} = house ${house} → ${exceptions ? (excepted ? "house–Rashi exception applies" : "house rule applies") : "outside the five houses"}`,
        explanation: exceptions ? `For house ${house}, check Mars against ${exceptions.map((index) => names[index]).join(" or ")}.` : "Count the reference Rashi as house 1, moving forward through the zodiac.",
      })),
      ...generalRules.map(({ label, applies }) => ({ title: label, calculation: applies ? "Applies" : "Does not apply" })),
      { title: "Read the result for this lesson", calculation: `${remaining} of 3 references remain after applying this rule set.`, explanation: "This result covers one chart. Marriage matching considers both charts and other factors." },
    ],
  };
}
