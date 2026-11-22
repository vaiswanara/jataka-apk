import type { City } from "../engine/cities";
import { computeTropicalLuminaries } from "../engine/panchangam";
import { bisectTime, DAY_MS, localMidnight, signedDegrees, toEphemerisDay, toJulianDay, wrapDegrees } from "./calendarToolMath";

const RAD = Math.PI / 180;
const AU_KM = 149_597_870.7;
const EARTH = 6378.137;
const FLATTENING = 1 / 298.257223563;
const SUN = 695700;
const MOON = 1737.4;
type Vector = [number, number, number];
type Interval = [start: number, end: number];
type Kind = "Total" | "Annular" | "Partial" | "Penumbral";
type View = {
  kind: Kind;
  peak: number;
  peakVisible: boolean;
  contacts: { label: string; time: number; visible: boolean }[];
  visible: Interval[];
};

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = (v: Vector) => Math.hypot(...v);
const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const angle = (a: Vector, b: Vector) => Math.atan2(length([
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
]), dot(a, b));

function minimize([start, end]: Interval, measure: (ms: number) => number) {
  while (end - start > 1000) {
    const third = (end - start) / 3;
    if (measure(start + third) < measure(end - third)) end -= third;
    else start += third;
  }
  return (start + end) / 2;
}

function contacts(interval: Interval, peak: number, metric: (ms: number) => number): Interval | undefined {
  if (metric(peak) >= 0 || metric(interval[0]) <= 0 || metric(interval[1]) <= 0) return;
  return [
    bisectTime(interval[0], peak, (ms) => metric(ms) <= 0),
    bisectTime(peak, interval[1], (ms) => metric(ms) > 0),
  ];
}

function aboveHorizon([start, end]: Interval, altitude: (ms: number) => number): Interval[] {
  const intervals: Interval[] = [];
  let visibleStart = altitude(start) >= 0 ? start : undefined;
  let left = start;
  while (left < end) {
    const right = Math.min(end, left + 4 * 60_000);
    const visible = altitude(right) >= 0;
    if (visibleStart === undefined && visible) visibleStart = bisectTime(left, right, (ms) => altitude(ms) >= 0);
    else if (visibleStart !== undefined && !visible) {
      intervals.push([visibleStart, bisectTime(left, right, (ms) => altitude(ms) < 0)]);
      visibleStart = undefined;
    }
    left = right;
  }
  if (visibleStart !== undefined && visibleStart < end) intervals.push([visibleStart, end]);
  return intervals;
}

function equatorial(longitude: number, latitude: number, distance: number, obliquity: number): Vector {
  const lon = longitude * RAD;
  const lat = latitude * RAD;
  const x = distance * Math.cos(lat) * Math.cos(lon);
  const y = distance * Math.cos(lat) * Math.sin(lon);
  const z = distance * Math.sin(lat);
  return [x, y * Math.cos(obliquity) - z * Math.sin(obliquity), y * Math.sin(obliquity) + z * Math.cos(obliquity)];
}

export function calculateLocalEclipses(date: string, city: City) {
  const start = localMidnight(date, city);
  const end = start + 366 * DAY_MS;
  const lat = city.latitude * RAD;
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const height = city.altitude / 1000;
  const eccentricitySquared = FLATTENING * (2 - FLATTENING);
  const primeVertical = EARTH / Math.sqrt(1 - eccentricitySquared * sinLat ** 2);
  const dip = Math.sqrt(2 * Math.max(0, height) / EARTH);
  const cache = new Map<number, ReturnType<typeof computeTropicalLuminaries>>();
  const positions = (ms: number) => {
    const existing = cache.get(ms);
    if (existing) return existing;
    const result = computeTropicalLuminaries(toEphemerisDay(ms));
    cache.set(ms, result);
    return result;
  };

  function geometry(ms: number) {
    const jdOffset = toJulianDay(ms) - 2451545;
    const century = jdOffset / 36525;
    const obliquity = (23.439291 - 0.0130042 * century) * RAD;
    const sidereal = wrapDegrees(280.46061837 + 360.98564736629 * jdOffset + 0.000387933 * century ** 2 + city.longitude) * RAD;
    const overhead: Vector = [cosLat * Math.cos(sidereal), cosLat * Math.sin(sidereal), sinLat];
    const observer: Vector = [
      (primeVertical + height) * overhead[0], (primeVertical + height) * overhead[1],
      (primeVertical * (1 - eccentricitySquared) + height) * overhead[2],
    ];
    const { sun, moon } = positions(ms);
    const sphere = ({ longitude, latitude, distance }: typeof sun) => equatorial(longitude, latitude, distance * AU_KM, obliquity);
    const sunVector = sphere(sun);
    const moonVector = sphere(moon);
    const localSun = minus(sunVector, observer);
    const localMoon = minus(moonVector, observer);
    const semidiameter = (vector: Vector, radius: number) => Math.asin(radius / length(vector));
    // Upper limb, standard near-horizon refraction and a smooth horizon.
    const altitude = (vector: Vector, radius: number) => Math.asin(dot(vector, overhead) / length(vector))
      + semidiameter(vector, radius) + 34 / 60 * RAD + dip;
    const solarSeparation = angle(localSun, localMoon);
    const solarRadii = [semidiameter(localSun, SUN), semidiameter(localMoon, MOON)];
    const sunDistance = length(sunVector);
    const axial = -dot(sunVector, moonVector) / sunDistance;
    const axisDistance = Math.sin(angle(sunVector, moonVector)) * length(moonVector);
    // Danjon approximation (NASA 1.01 factor, including mean oblateness).
    const shadowEarth = EARTH * 1.01;
    const umbra = shadowEarth - axial * (SUN - shadowEarth) / sunDistance;
    const penumbra = shadowEarth + axial * (SUN + shadowEarth) / sunDistance;
    return { solarSeparation, solarRadii, sunAlt: altitude(localSun, SUN), moonAlt: altitude(localMoon, MOON),
      axisDistance, umbra, penumbra };
  }

  function event(phase: number, solar: boolean): View | undefined {
    const interval: Interval = [phase - DAY_MS / 2, phase + DAY_MS / 2];
    const measure = (ms: number) => solar ? geometry(ms).solarSeparation : geometry(ms).axisDistance;
    const peak = minimize(interval, measure);
    const altitude = (ms: number) => solar ? geometry(ms).sunAlt : geometry(ms).moonAlt;
    const steps: View["contacts"] = [];
    const add = (pair: Interval | undefined, begins: string, ends: string) => {
      if (pair) steps.push({ label: begins, time: pair[0], visible: altitude(pair[0]) >= 0 },
        { label: ends, time: pair[1], visible: altitude(pair[1]) >= 0 });
    };
    let outer: Interval | undefined;
    let kind: Kind;
    if (solar) {
      outer = contacts(interval, peak, (ms) => {
        const { solarSeparation, solarRadii: [sun, moon] } = geometry(ms);
        return solarSeparation - sun - moon;
      });
      const inner = outer && contacts(outer, peak, (ms) => {
        const { solarSeparation, solarRadii: [sun, moon] } = geometry(ms);
        return solarSeparation - Math.abs(sun - moon);
      });
      const { solarRadii: [sun, moon] } = geometry(peak);
      const central = moon >= sun ? "Total" : "Annular";
      kind = inner && aboveHorizon(inner, altitude).length ? central : "Partial";
      add(outer, "First contact", "Last contact");
      add(inner, `${central} phase begins`, `${central} phase ends`);
    } else {
      const shadow = (ms: number, type: "penumbra" | "umbra", lunarRadius: number) => {
        const at = geometry(ms);
        return at.axisDistance - at[type] - lunarRadius;
      };
      outer = contacts(interval, peak, (ms) => shadow(ms, "penumbra", MOON));
      const partial = outer && contacts(outer, peak, (ms) => shadow(ms, "umbra", MOON));
      const total = partial && contacts(partial, peak, (ms) => shadow(ms, "umbra", -MOON));
      kind = total && aboveHorizon(total, altitude).length ? "Total"
        : partial && aboveHorizon(partial, altitude).length ? "Partial" : "Penumbral";
      add(outer, "Penumbral phase begins", "Penumbral phase ends");
      add(partial, "Umbral phase begins", "Umbral phase ends");
      add(total, "Totality begins", "Totality ends");
    }
    if (!outer) return;
    const visible = aboveHorizon(outer, altitude).map(([from, to]): Interval => [Math.max(from, start), Math.min(to, end)])
      .filter(([from, to]) => from < to);
    if (!visible.length) return;
    return { kind, peak, peakVisible: altitude(peak) >= 0, visible, contacts: steps.sort((a, b) => a.time - b.time) };
  }

  const phaseAngle = (ms: number) => {
    const { sun, moon } = positions(ms);
    return wrapDegrees(moon.longitude - sun.longitude);
  };
  const solar: View[] = [];
  const lunar: View[] = [];
  for (const [target, results] of [[0, solar], [180, lunar]] as const) {
    const phasePassed = (ms: number) => signedDegrees(phaseAngle(ms) - target) >= 0;
    for (let left = start - DAY_MS; left < end + DAY_MS; left += DAY_MS) {
      if (!phasePassed(left) && phasePassed(left + DAY_MS)) {
        const phase = bisectTime(left, left + DAY_MS, phasePassed);
        const { moon } = positions(phase);
        if (Math.abs(moon.latitude) > (target === 0 ? 1.75 : 1.65)) continue;
        const eclipse = event(phase, target === 0);
        if (eclipse) results.push(eclipse);
      }
    }
  }
  return { solar, lunar, end };
}
