import type { City } from "../engine/cities";
import { computeHouses, computePanchang, computeVargaPosition, type AyanamshaMode, type PanchangSnapshot, type PlanetRow } from "../engine/panchangam";
import { calculateHora, CHALDEAN_ORDER, HORA_LORD_NAMES } from "./astroClockMath";
import { calculatePanchaka } from "./doshas";
import { calculateGhatiSunrise, formatElapsedTime } from "./ghatiPhala";
import { SHORT_RASHI_NAMES } from "./jataka";
import {
  type calculateVarjyamDetails, type VedicCalendarDetails, DURMUHURTHA_SEGMENTS, NAKSHATRA_NAMES,
  VARA_NAMES_FULL, formatEndDateTime, formatEndDetails,
} from "./panchangaMath";

export const PANCHANGA_TOPIC_GROUPS = [
  {
    label: "Panchanga Basics",
    topics: [
      { id: "masa", label: "Maasam" },
      { id: "tithi", label: "Paksha-Tithi" },
      { id: "hora", label: "Vaara (Horas)" },
      { id: "nakshatra", label: "Nakshatra" },
      { id: "yoga", label: "Yoga" },
      { id: "karana", label: "Karana" },
    ],
  },
  {
    label: "Solar Times & Muhurthas",
    topics: [
      { id: "sunrise", label: "Sunrise" },
      { id: "sunset", label: "Sunset" },
      { id: "brahma", label: "Brahma Muhurtham" },
      { id: "abhijit", label: "Abhijith Muhurtha" },
    ],
  },
  {
    label: "Periods to Check",
    topics: [
      { id: "rahu", label: "Rahu Kalam" },
      { id: "yama", label: "Yamagandam" },
      { id: "gulika", label: "Gulika Kalam" },
      { id: "durmuhurtha", label: "Durmuhurtham" },
      { id: "varjyam", label: "Varjyam" },
    ],
  },
  {
    label: "Lagna & Muhurtha Checks",
    topics: [
      { id: "pushkara", label: "Pushkaramsha" },
      { id: "lagnaTyajyam", label: "Lagna Tyajyam" },
      { id: "panchaka", label: "Panchakam" },
    ],
  },
] as const;

type PanchangaTopic = (typeof PANCHANGA_TOPIC_GROUPS)[number]["topics"][number];
export const PANCHANGA_TOPICS = PANCHANGA_TOPIC_GROUPS.flatMap<PanchangaTopic>(({ topics }) => topics);

export interface PanchangaLessonContext {
  panchang: PanchangSnapshot;
  masa: VedicCalendarDetails["masa"];
  formattedTithi: string;
  varjyam: ReturnType<typeof calculateVarjyamDetails> | null;
  durmuhurthas: { start: number; end: number }[];
  planets: PlanetRow[];
  city: City;
  date: string;
  weekday: number;
  jd: number;
  epoch: number;
  ayanamsha: AyanamshaMode;
}

type TopicId = (typeof PANCHANGA_TOPICS)[number]["id"];
type Lesson = {
  title: string;
  value: string;
  detail?: string;
  steps: { title: string; calculation: string; explanation?: string }[];
};

const DAY_MS = 86_400_000;
const lunarSpan = 360 / 27;
const degrees = (value: number) => `${value.toFixed(4)}°`;
const wrap = (value: number) => (value % 360 + 360) % 360;
const jdToMs = (jd: number) => (jd - 2440587.5) * DAY_MS;
const PUSHKARA = [
  { element: "Fire", parts: [7, 9] },
  { element: "Earth", parts: [3, 5] },
  { element: "Air", parts: [6, 8] },
  { element: "Water", parts: [1, 3] },
];
const TYAJYAM = [
  { name: "Bhujanga", signs: [0, 1, 5, 8], start: 0, end: 3 },
  { name: "Gridhra", signs: [2, 4, 6, 10], start: 13.5, end: 16.5 },
  { name: "Rahu", signs: [3, 7, 9, 11], start: 27, end: 30 },
];

function findLagnaCrossing(context: PanchangaLessonContext, longitude: number, target: number) {
  const { city, jd, ayanamsha, epoch } = context;
  if (Math.abs(city.latitude) >= 66) return undefined;
  if (target === longitude) return epoch;
  const direction = Math.sign(target - longitude);
  const longitudeAt = (offset: number) => {
    const current = computeHouses(jd + offset / DAY_MS, city.latitude, city.longitude, "W", ayanamsha).ascendant;
    return longitude + wrap(current - longitude + 180) - 180;
  };
  let previous = longitude;
  const increment = 8 * 60_000;
  for (let elapsed = increment; elapsed <= 5 * 3_600_000; elapsed += increment) {
    const at = longitudeAt(elapsed * direction);
    if (!Number.isFinite(at) || (at - previous) * direction <= 0) return undefined;
    if ((at - target) * direction >= 0) {
      let near = elapsed - increment;
      let far = elapsed;
      while (far - near > 1000) {
        const mid = (near + far) / 2;
        if ((longitudeAt(mid * direction) - target) * direction >= 0) far = mid;
        else near = mid;
      }
      return epoch + (near + far) / 2 * direction;
    }
    previous = at;
  }
  return undefined;
}

function lagnaLesson(id: "pushkara" | "lagnaTyajyam", context: PanchangaLessonContext): Lesson {
  const { jd, city, ayanamsha } = context;
  const longitude = wrap(computeHouses(jd, city.latitude, city.longitude, "W", ayanamsha).ascendant);
  if (!Number.isFinite(longitude)) throw new Error("Lagna is unavailable at the selected time.");
  const sign = Math.floor(longitude / 30);
  const withinSign = longitude % 30;
  const signName = SHORT_RASHI_NAMES[sign];
  const placement = { title: "Find the Lagna at the selected time", calculation: `${degrees(longitude)} in the zodiac → ${signName} ${degrees(withinSign)}` };
  if (id === "pushkara") {
    const partSize = 30 / 9;
    const part = Math.floor(withinSign / partSize) + 1;
    const rule = PUSHKARA[sign % 4];
    const d9 = computeVargaPosition(longitude, 9);
    return {
      title: "Pushkara Navamsha of Lagna",
      value: rule.parts.includes(part) ? "Lagna is in Pushkara Navamsha" : "Lagna is outside Pushkara Navamsha",
      steps: [
        placement,
        { title: "Find the Navamsha number", calculation: `Floor(${degrees(withinSign)} ÷ 3°20′) + 1 = ${part} → ${SHORT_RASHI_NAMES[d9.rasiIndex]} in D9` },
        { title: "Compare with the two Pushkara portions for this sign", calculation: `${signName} (${rule.element}) → ${rule.parts.map((number) => `part ${number}: ${degrees((number - 1) * partSize)} to ${degrees(number * partSize)}`).join(" or ")}`,
          explanation: "Each portion includes its lower boundary. Its upper boundary starts the next portion." },
      ],
    };
  }

  const rule = TYAJYAM.find(({ signs }) => signs.includes(sign))!;
  const isTyajya = withinSign >= rule.start && withinSign < rule.end;
  const start = findLagnaCrossing(context, longitude, sign * 30 + rule.start);
  const end = findLagnaCrossing(context, longitude, sign * 30 + rule.end);
  const clock = clockFor(context);
  const window = start !== undefined && end !== undefined && end > start ? `${clock(start)} - ${clock(end)}` : undefined;
  return {
    title: "Lagna Tyajyam at the selected time",
    value: isTyajya ? `Inside ${rule.name} Tyajyam` : `Outside ${rule.name} Tyajyam`,
    detail: window,
    steps: [
      placement,
      { title: "Look up the degree range for this Lagna", calculation: `${signName} → ${rule.name}: ${degrees(rule.start)} to ${degrees(rule.end)}`, explanation: "This lesson uses the angular ranges in B. V. Raman’s Muhurtha." },
      { title: "Compare the Lagna degree with the range", calculation: `${degrees(withinSign)} is ${isTyajya ? "inside" : "outside"} this range`, explanation: "Include the lower boundary and exclude the upper boundary." },
      { title: "Find the clock times of the two degree crossings", calculation: window ?? "A continuous crossing could not be resolved for this location and time.", explanation: "The engine recomputes Lagna around the selected time to find both boundaries for the current Rashi." },
    ],
  };
}

function span(ms: number) {
  const { time, seconds } = formatElapsedTime(Math.round(ms / 1000));
  return seconds ? `${time} ${seconds}` : time;
}

function shiftDate(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

function shiftedPanchanga(context: PanchangaLessonContext, days: number) {
  const [year, month, day] = shiftDate(context.date, days).split("-").map(Number);
  const { city } = context;
  return computePanchang(year, month, day, city.latitude, city.longitude, city.altitude, context.ayanamsha);
}

function clockFor(context: PanchangaLessonContext) {
  return (ms: number) => formatEndDateTime(ms, context.date, context.city.timeZone);
}

function angularLesson(id: "tithi" | "nakshatra" | "yoga" | "karana", context: PanchangaLessonContext): Lesson {
  const { panchang } = context;
  const sun = panchang.planets.find(({ name }) => name === "Sun")?.longitude;
  const moon = panchang.planets.find(({ name }) => name === "Moon")?.longitude;
  if (sun === undefined || moon === undefined) throw new Error("Sun and Moon positions at sunrise are unavailable.");

  const anga = panchang[id];
  const difference = wrap(moon - sun);
  const sumRule = id === "yoga" ? wrap(moon + sun) : undefined;
  const angle = id === "nakshatra" ? wrap(moon) : sumRule ?? difference;
  const unit = { tithi: 12, nakshatra: lunarSpan, yoga: lunarSpan, karana: 6 }[id];
  const unitText = unit === lunarSpan ? "13° 20′" : `${unit}°`;
  const angleRule = id === "nakshatra" ? "Use the Moon’s longitude" : id === "yoga" ? "Add the longitudes" : "Subtract the Sun’s longitude";
  const angleCalculation = id === "nakshatra"
    ? `Moon = ${degrees(moon)}`
    : `Moon ${degrees(moon)} ${id === "yoga" ? "+" : "−"} Sun ${degrees(sun)} → ${degrees(angle)} within 0°–360°`;
  const steps = [
    { title: angleRule, calculation: angleCalculation, explanation: "Use the positions at sunrise. The displayed angles are rounded." },
    { title: "Count complete divisions and add one", calculation: `${degrees(angle)} ÷ ${unitText} → ${anga.index - 1} complete divisions → No. ${anga.index}` },
  ];
  if (id === "tithi") {
    const waxing = anga.index <= 15;
    steps.push({
      title: "Identify the Paksha",
      calculation: `Tithi ${anga.index} of 30 → ${waxing ? "Shukla" : "Krishna"} Paksha → ${context.formattedTithi}`,
      explanation: "Numbers 1–15 are Shukla, ending in Purnima. Numbers 16–30 are Krishna, ending in Amavasya.",
    });
  } else if (id === "nakshatra") {
    const into = angle - (anga.index - 1) * lunarSpan;
    const pada = Math.min(4, Math.max(1, Math.floor(into / (lunarSpan / 4)) + 1));
    steps.push({
      title: "Find the Pada at sunrise",
      calculation: `${degrees(angle)} − ${degrees((anga.index - 1) * lunarSpan)} = ${degrees(Math.max(0, into))} into ${anga.name} → Pada ${pada}`,
      explanation: "Each of the four Padas spans 3° 20′.",
    });
  } else if (id === "karana") {
    steps.push({
      title: "Identify the half-Tithi and its name",
      calculation: `Karana ${anga.index} → ${anga.index % 2 ? "first" : "second"} half of Tithi ${Math.ceil(anga.index / 2)} → ${anga.name}`,
      explanation: "Numbers 2–57 repeat the seven movable Karanas. Numbers 1, 58, 59 and 60 are fixed.",
    });
  }
  return { title: `${PANCHANGA_TOPICS.find((topic) => topic.id === id)!.label} at sunrise`, value: id === "tithi" ? context.formattedTithi : anga.name, steps };
}

function daytimeLesson(context: PanchangaLessonContext, title: string, parts: number, windows: readonly { start: number; end: number }[], weekday: string): Lesson {
  const { sunrise, sunset } = context.panchang;
  const clock = clockFor(context);
  if (!(sunset > sunrise) || sunset - sunrise >= DAY_MS
    || formatEndDetails(sunrise, context.date, context.city.timeZone)?.hasDate
    || formatEndDetails(sunset, context.date, context.city.timeZone)?.hasDate) {
    throw new Error("The Panchanga result does not contain both sunrise and sunset on the selected local date.");
  }
  const length = (sunset - sunrise) / parts;
  if (!windows.length) throw new Error(`${title} is unavailable for this date.`);
  const intervals = windows.map(({ start, end }) => `${clock(start)} – ${clock(end)}`);
  const slots = windows.map(({ start }) => Math.round((start - sunrise) / length) + 1);
  return {
    title,
    value: intervals.join(" · "),
    steps: [
      { title: "Find the daylight duration", calculation: `${clock(sunset)} − ${clock(sunrise)} = ${span(sunset - sunrise)}` },
      { title: "Divide daylight into equal parts", calculation: `${span(sunset - sunrise)} ÷ ${parts} ≈ ${span(length)} per part` },
      {
        title: "Find the part used by the app",
        calculation: `${weekday} → ${slots.length > 1 ? "parts" : "part"} ${slots.join(", ")}`,
        explanation: "Count the first part from sunrise as 1.",
      },
      ...intervals.map((interval, index) => ({
        title: `Calculate the interval for part ${slots[index]}`,
        calculation: `Sunrise + ${slots[index] - 1} × one part → ${interval}`,
        explanation: "Add one more part to the start time to get the end time.",
      })),
    ],
  };
}

export function buildPanchangaLesson(id: TopicId, context: PanchangaLessonContext): Lesson {
  const { panchang, city, date, epoch, masa, varjyam } = context;
  const clock = clockFor(context);
  switch (id) {
    case "pushkara":
    case "lagnaTyajyam":
      return lagnaLesson(id, context);
    case "brahma": {
      const sunrise = calculateGhatiSunrise(date, city);
      const start = sunrise - 96 * 60_000;
      const end = sunrise - 48 * 60_000;
      const appWindow = panchang.muhurats.find(({ name }) => /^brahma/i.test(name));
      return {
        title: "Brahma Muhurtham",
        value: `${clock(start)} - ${clock(end)}`,
        detail: "Fixed 48-minute convention",
        steps: [
          { title: "Find local sunrise", calculation: `${city.name} → ${clock(sunrise)}` },
          { title: "Subtract two Muhurthas for the start", calculation: `${clock(sunrise)} − 2 × 48 min = ${clock(start)}` },
          { title: "Subtract one Muhurtha for the end", calculation: `${clock(sunrise)} − 48 min = ${clock(end)}` },
          ...(appWindow ? [{ title: "Compare with the existing Panchanga engine window", calculation: `${clock(appWindow.start)} - ${clock(appWindow.end)}`, explanation: "The engine labels the full 96 minutes leading up to sunrise as Brahma Muhurta." }] : []),
        ],
      };
    }
    case "tithi":
    case "nakshatra":
    case "yoga":
    case "karana":
      return angularLesson(id, context);
    case "masa": {
      const { previousNewMoon, nextNewMoon, previousSign, nextSign } = masa.calculation;
      return {
        title: "Maasam at sunrise",
        value: masa.name,
        steps: [
          { title: "Find the two new moons around sunrise", calculation: `${clock(jdToMs(previousNewMoon))} → ${clock(jdToMs(nextNewMoon))}`, explanation: "The app searches for the conjunctions of the Sun and Moon before and after this sunrise." },
          { title: "Compare the Sun’s Rashi at both new moons", calculation: `${SHORT_RASHI_NAMES[previousSign]} → ${SHORT_RASHI_NAMES[nextSign]}` },
          {
            title: "Apply the app’s lunar-month table",
            calculation: `${SHORT_RASHI_NAMES[masa.monthIndex]} → ${masa.name}`,
            explanation: masa.isAdhika
              ? "The Sun was in the same Rashi at both new moons. The app uses the next solar sign in the table and adds Adhika."
              : masa.isNija ? "The Sun changed Rashi. This month follows an Adhika month of the same name, so the app adds Nija."
                : "The Sun changed Rashi. The app uses its sign at the later new moon in the month table.",
          },
        ],
      };
    }
    case "hora": {
      const before = epoch < panchang.sunrise;
      const day = before ? shiftedPanchanga(context, -1) : panchang;
      const nextSunrise = before ? panchang.sunrise : calculateGhatiSunrise(shiftDate(date, 1), city);
      if (!(day.sunrise <= epoch && epoch < nextSunrise && day.sunrise < day.sunset && day.sunset < nextSunrise)) {
        throw new Error("The sunrise and sunset values do not define a complete Vaara for this clock time.");
      }
      const weekday = before ? (context.weekday + 6) % 7 : context.weekday;
      const hora = calculateHora(day.sunrise, day.sunset, nextSunrise, epoch, weekday);
      return {
        title: "Vaara and Hora at the selected time",
        value: `${VARA_NAMES_FULL[weekday]} · ${HORA_LORD_NAMES[hora.lord]} Hora`,
        steps: [
          { title: "Find the Vaara", calculation: `${clock(day.sunrise)} → ${clock(nextSunrise)}`, explanation: before ? "The selected time is before today’s sunrise, so use the preceding Vaara." : "For Horas, the Vaara runs from sunrise until the next sunrise." },
          { title: `Divide the ${hora.isDaytime ? "daylight" : "night"} into 12 Horas`, calculation: `${span(hora.span)} ÷ 12 ≈ ${span(hora.length)} per Hora` },
          { title: "Find the Hora containing the selected time", calculation: `Hora ${hora.index + 1} of the ${hora.isDaytime ? "day" : "night"}: ${clock(hora.start + hora.index * hora.length)} – ${clock(hora.end)}` },
          { title: "Follow the planetary order from the Vaara lord", calculation: `${HORA_LORD_NAMES[hora.firstLord]} + ${hora.offset} steps → ${HORA_LORD_NAMES[hora.lord]}`, explanation: `${CHALDEAN_ORDER.map((key) => HORA_LORD_NAMES[key]).join(" → ")}. The same cycle continues through the night.` },
        ],
      };
    }
    case "sunrise":
    case "sunset": {
      const rising = id === "sunrise";
      const localDay = formatEndDetails(panchang[id], date, city.timeZone);
      const utcDate = Date.parse(`${date}T00:00:00Z`);
      const fallback = Math.abs(city.latitude) >= 65 && panchang[id] === utcDate + (rising ? 6 : 18) * 3_600_000;
      return {
        title: rising ? "Sunrise" : "Sunset",
        value: fallback ? "Engine fallback time" : clock(panchang[id]),
        steps: [
          { title: "Set the observer’s location", calculation: `${city.name} · ${city.latitude}° latitude · ${city.longitude}° longitude · ${city.altitude} m elevation` },
          {
            title: `Search for the Sun’s ${rising ? "rising" : "setting"} at the horizon`,
            calculation: `Swiss Ephemeris starts searching from ${rising ? "00:00" : "12:00"} UTC on ${date}.`,
            explanation: "The engine uses the location and includes atmospheric refraction.",
          },
          { title: "Read the result on the local clock", calculation: `${city.timeZone} → ${clock(panchang[id])}`, explanation: fallback ? "The engine used its polar fallback. This time is an estimate from the fallback rule." : localDay?.hasDate ? "The event returned by the daily engine falls on an adjacent local date." : undefined },
        ],
      };
    }
    case "rahu":
    case "yama":
    case "gulika":
    case "abhijit": {
      const key = { rahu: "rahu", yama: "yama", gulika: "guli", abhijit: "abhijit" }[id];
      const windows = panchang.muhurats.filter(({ name }) => name.toLowerCase().includes(key));
      const title = PANCHANGA_TOPICS.find((topic) => topic.id === id)!.label;
      return daytimeLesson(context, title, id === "abhijit" ? 15 : 8, windows, id === "abhijit" ? "Abhijith rule" : panchang.vara);
    }
    case "durmuhurtha": {
      const weekday = VARA_NAMES_FULL[context.weekday];
      const count = DURMUHURTHA_SEGMENTS[context.weekday]?.length ?? 0;
      if (context.durmuhurthas.length !== count) throw new Error("The weekday’s Durmuhurtham intervals are unavailable.");
      return daytimeLesson(context, "Durmuhurtham", 15, context.durmuhurthas, weekday);
    }
    case "varjyam": {
      if (!varjyam) throw new Error("Moon position at the selected time is unavailable.");
      const duration = varjyam.nakshatraEnd - varjyam.nakshatraStart;
      const intervals = varjyam.windows.map(({ start, end }) => `${clock(start)} – ${clock(end)}`);
      return {
        title: `Varjyam · ${NAKSHATRA_NAMES[varjyam.nakshatraIndex]}`,
        value: intervals.join(" · "),
        steps: [
          { title: "Find when the Moon enters and leaves the Nakshatra", calculation: `${clock(varjyam.nakshatraStart)} → ${clock(varjyam.nakshatraEnd)} = ${span(duration)}`, explanation: "Use the Nakshatra at the selected clock time." },
          ...varjyam.startOffsetGhatis.map((offset, index) => ({
            title: `Apply the offset ${offset} of 60`,
            calculation: `Nakshatra start + (${offset} ÷ 60) × ${span(duration)} → ${intervals[index]}`,
            explanation: `Add ${span(duration * offset / 60)} to the Nakshatra start. Then add ${span(duration * 4 / 60)} (4/60 of the Nakshatra duration) to find the end.`,
          })),
        ],
      };
    }
    case "panchaka": {
      const lagnaAngle = computeHouses(context.jd, city.latitude, city.longitude, "P", context.ayanamsha).ascendant;
      const result = calculatePanchaka(context.planets, lagnaAngle, VARA_NAMES_FULL[context.weekday]);
      if (!result) throw new Error("Panchakam inputs are unavailable at the selected time.");
      const { tithi, weekday, nakshatra, lagna } = result.inputs;
      return {
        title: "Panchakam at the selected time",
        value: result.name,
        steps: [
          { title: "Find the four numbers", calculation: `Tithi ${tithi} · Vaara ${weekday} · Nakshatra ${nakshatra} · Lagna ${lagna}`, explanation: "Tithi is counted from 1 to 30, Vaara from Sunday, Nakshatra from Ashwini, and Lagna from Mesha. This follows the app’s Muhurtha rule." },
          { title: "Add them and divide by nine", calculation: `(${tithi} + ${weekday} + ${nakshatra} + ${lagna}) = ${tithi + weekday + nakshatra + lagna} → remainder ${result.remainder} after division by 9` },
          { title: "Look up the remainder", calculation: `${result.remainder} → ${result.name}`, explanation: "The app maps 1 to Mrityu, 2 to Agni, 4 to Raja, 6 to Chora, and 8 to Roga. The other remainders are Rahita." },
        ],
      };
    }
  }
}
