import { useMemo, useState } from "react";
import {
  computeHouses,
  computePanchang,
  computePlanets,
  julianDay,
} from "../engine/panchangam";
import { CITIES, cityByKey } from "../engine/cities";
import { formatClock, localToUtc, rashiIndex } from "../lib/format";

export default function MuhurthaPage() {
  const [cityKey, setCityKey] = useState("hyderabad");
  const [dateStr, setDateStr] = useState("2026-11-15");
  const [timeStr, setTimeStr] = useState("14:51");
  const city = cityByKey(cityKey);

  const outcome = useMemo(() => {
    const [y, m, d] = dateStr.split("-").map(Number);
    try {
      const panchang = computePanchang(y, m, d, city.latitude, city.longitude, city.altitude, 1);
      const { hourUt } = localToUtc(dateStr, timeStr, city.timeZone);
      const jd = julianDay(y, m, d, hourUt);
      const planets = computePlanets(jd, 1);
      const houses = computeHouses(jd, city.latitude, city.longitude, "P", 1);
      return { panchang, planets, ascendant: houses.ascendant };
    } catch (e) { return null; }
  }, [dateStr, timeStr, city]);

  if (!outcome) return <div style={{ color: "white" }}>Loading...</div>;

  return (
    <div style={{ padding: "20px", background: "#0a0a0f", minHeight: "100vh", color: "#f1f5f9" }}>
      <div style={{ display: "flex", gap: "10px", marginBottom: "30px", background: "#1e293b", padding: "10px", borderRadius: "8px" }}>
        <input type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} />
        <input type="time" value={timeStr} onChange={(e) => setTimeStr(e.target.value)} />
        <select value={cityKey} onChange={(e) => setCityKey(e.target.value)}>{CITIES.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}</select>
      </div>

      <div style={{ display: "flex", gap: "40px", alignItems: "flex-start" }}>
        <SouthIndianChart planets={outcome.planets} ascendant={outcome.ascendant} />
        <div style={{ fontSize: "1.2rem" }}>
          <h2 style={{ color: "#fbbf24", marginBottom: "20px" }}>Muhurtha & Panchanga Details</h2>
          <div style={{ lineHeight: "2" }}>
            <p><b>Ascendant (Lagna):</b> {(outcome.ascendant % 30).toFixed(2)}°</p>
            <p><b>Vara:</b> {outcome.panchang.vara}</p>
            <p><b>Tithi:</b> {outcome.panchang.tithi.name} <small>(Ends: {formatClock(outcome.panchang.tithi.end, city.timeZone)})</small></p>
            <p><b>Nakshatra:</b> {outcome.panchang.nakshatra.name} <small>(Ends: {formatClock(outcome.panchang.nakshatra.end, city.timeZone)})</small></p>
          </div>
        </div>
      </div>
    </div>
  );
}

function SouthIndianChart({ planets, ascendant }: { planets: any[], ascendant: number }) {
  const short: Record<string, string> = { Sun: "Su", Moon: "Ch", Mars: "Ku", Mercury: "Bu", Jupiter: "Gu", Venus: "Sk", Saturn: "Sa", Rahu: "Ra", Ketu: "Ke" };
  const ascRashi = rashiIndex(ascendant);
  const map: Record<number, string[]> = Array.from({ length: 12 }, () => []);
  map[ascRashi].push("Asc");
  planets.forEach(p => map[rashiIndex(p.longitude)].push(short[p.name] || p.name));

  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: "100px 100px 100px 100px",
      gridTemplateRows: "100px 100px 100px 100px",
      gridTemplateAreas: `'r11 r0 r1 r2' 'r10 d1 d1 r3' 'r9 d1 d1 r4' 'r8 r7 r6 r5'`,
      border: "2px solid #475569",
      width: "400px",
      height: "400px"
    }}>
      {[11, 0, 1, 2, 10, 3, 9, 4, 8, 7, 6, 5].map(r => (
        <div key={r} style={{ gridArea: `r${r}`, border: "1px solid #475569", background: "#1e293b", padding: "5px", fontSize: "14px", fontWeight: "bold" }}>
          {map[r].join(", ")}
        </div>
      ))}
      <div style={{ gridArea: "d1", display: "flex", alignItems: "center", justifyContent: "center", background: "#1e293b", fontWeight: "bold", color: "#fbbf24", fontSize: "20px" }}>D1</div>
    </div>
  );
}
