import { useMemo, useState } from "react";
import {
  AYANAMSHAS,
  computePlanets,
  computeVimshottari,
  julianDay,
  type AyanamshaMode,
  type DashaSnapshot,
} from "../engine/panchangam";
import { CITIES, cityByKey } from "../engine/cities";
import { formatDate, localToUtc } from "../lib/format";

export default function DashaView() {
  const [cityKey, setCityKey] = useState("hyderabad");
  const [ayanamsha, setAyanamsha] = useState<AyanamshaMode>(1);
  const [dateStr, setDateStr] = useState("1995-08-15");
  const [timeStr, setTimeStr] = useState("10:30");
  const city = cityByKey(cityKey);

  const outcome = useMemo<
    | { dasha: DashaSnapshot; moon: number; error?: undefined }
    | { error: string }
  >(() => {
    const [y, m, d] = dateStr.split("-").map(Number);
    if (!y || !m || !d) return { error: "దయచేసి చెల్లిన పుట్టిన తేదీ ఎంచుకోండి." };
    try {
      const { hourUt, epochMs } = localToUtc(dateStr, timeStr, city.timeZone);
      const jd = julianDay(y, m, d, hourUt);
      const planets = computePlanets(jd, ayanamsha);
      const moon = planets.find((p) => p.id === 1)?.longitude ?? 0;
      const dasha = computeVimshottari(moon, epochMs, Date.now());
      return { dasha, moon };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  }, [dateStr, timeStr, city, ayanamsha]);

  return (
    <section className="panel">
      <h2>వింశోత్తరి దశ (Vimshottari Dasha)</h2>
      <p className="hint">
        జన్మ సమయాన్ని బట్టి చంద్రుని నక్షత్రం నుండి ప్రస్తుత మహాదశ / అంతర్దశ / ప్రత్యంతర్దశ.
      </p>

      <div className="controls">
        <div className="field">
          <label htmlFor="ds-city">పుట్టిన నగరం (Birth City)</label>
          <select id="ds-city" value={cityKey} onChange={(e) => setCityKey(e.target.value)}>
            {CITIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name} ({c.telugu})
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="ds-date">పుట్టిన తేదీ (Date of Birth)</label>
          <input id="ds-date" type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="ds-time">పుట్టిన సమయం (Time)</label>
          <input id="ds-time" type="time" value={timeStr} onChange={(e) => setTimeStr(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="ds-ayan">అయనాంశ (Ayanamsha)</label>
          <select
            id="ds-ayan"
            value={ayanamsha}
            onChange={(e) => setAyanamsha(Number(e.target.value) as AyanamshaMode)}
          >
            {AYANAMSHAS.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {"error" in outcome && outcome.error && <div className="error">⚠️ {outcome.error}</div>}

      {"dasha" in outcome && outcome.dasha && (
        <>
          <div className="cards">
            <div className="card">
              <span className="label">జన్మ నక్షత్రం (Birth Nakshatra)</span>
              <span className="value">
                {outcome.dasha.nakshatra}
                <small>పాదం {outcome.dasha.pada}</small>
              </span>
            </div>
            <div className="card">
              <span className="label">ప్రస్తుత మహాదశ (Mahadasha)</span>
              <span className="value">
                {outcome.dasha.mahadasha}
                <small>ముగింపు {formatDate(outcome.dasha.mahadashaEnd, city.timeZone)}</small>
              </span>
            </div>
            <div className="card">
              <span className="label">ప్రస్తుత అంతర్దశ (Antardasha)</span>
              <span className="value">
                {outcome.dasha.antardasha}
                <small>ముగింపు {formatDate(outcome.dasha.antardashaEnd, city.timeZone)}</small>
              </span>
            </div>
            <div className="card">
              <span className="label">ప్రత్యంతర్దశ (Pratyantardasha)</span>
              <span className="value">
                {outcome.dasha.pratyantardasha}
                <small>ముగింపు {formatDate(outcome.dasha.pratyantardashaEnd, city.timeZone)}</small>
              </span>
            </div>
          </div>

          <p className="muted" style={{ marginTop: 14 }}>
            చంద్ర నిరయన అంశం: {outcome.moon.toFixed(4)}°
          </p>
        </>
      )}
    </section>
  );
}
