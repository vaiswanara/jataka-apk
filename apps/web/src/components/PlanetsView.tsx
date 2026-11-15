import { useMemo, useState } from "react";
import {
  AYANAMSHAS,
  computeHouses,
  computePlanets,
  julianDay,
  type AyanamshaMode,
  type PlanetRow,
} from "../engine/panchangam";
import { CITIES, cityByKey } from "../engine/cities";
import {
  formatDate,
  formatDms,
  localToUtc,
  nowLocal,
  rashiIndex,
  rashiLabel,
} from "../lib/format";

export default function PlanetsView() {
  const [cityKey, setCityKey] = useState("hyderabad");
  const [ayanamsha, setAyanamsha] = useState<AyanamshaMode>(1);
  const city = cityByKey(cityKey);
  const initial = nowLocal(city.timeZone);
  const [dateStr, setDateStr] = useState(initial.date);
  const [timeStr, setTimeStr] = useState(initial.time);

  const outcome = useMemo<
    | { planets: PlanetRow[]; jd: number; ascendant: number; cusps: number[]; error?: undefined }
    | { error: string }
  >(() => {
    const [y, m, d] = dateStr.split("-").map(Number);
    if (!y || !m || !d) return { error: "దయచేసి చెల్లిన తేదీ ఎంచుకోండి." };
    try {
      const { hourUt } = localToUtc(dateStr, timeStr, city.timeZone);
      const jd = julianDay(y, m, d, hourUt);
      const planets = computePlanets(jd, ayanamsha);
      const houses = computeHouses(jd, city.latitude, city.longitude, "P", ayanamsha);
      return { planets, jd, ascendant: houses.ascendant, cusps: houses.cusps };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  }, [dateStr, timeStr, city, ayanamsha]);

  return (
    <section className="panel">
      <h2>గ్రహ స్థానాలు (Planetary Positions)</h2>
      <p className="hint">
        నిరయన (Sidereal) స్థానాలు, గ్రహ బలం (Dignity), వక్రం (Retrograde), అస్తమయం (Combust).
      </p>

      <div className="controls">
        <div className="field">
          <label htmlFor="pl-city">నగరం (City)</label>
          <select id="pl-city" value={cityKey} onChange={(e) => setCityKey(e.target.value)}>
            {CITIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name} ({c.telugu})
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pl-date">తేదీ (Date)</label>
          <input id="pl-date" type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pl-time">సమయం (Time)</label>
          <input id="pl-time" type="time" value={timeStr} onChange={(e) => setTimeStr(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pl-ayan">అయనాంశ (Ayanamsha)</label>
          <select
            id="pl-ayan"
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

      {"planets" in outcome && outcome.planets && (
        <>
          <div className="cards" style={{ marginBottom: 18 }}>
            <div className="card">
              <span className="label">లగ్నం (Ascendant)</span>
              <span className="value">
                {rashiLabel(outcome.ascendant)}
                <small>{formatDms(outcome.ascendant)}</small>
              </span>
            </div>
            <div className="card">
              <span className="label">జూలియన్ డే (Julian Day)</span>
              <span className="value">{outcome.jd.toFixed(5)}</span>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>గ్రహం</th>
                <th>రాశి (Sign)</th>
                <th>అంశ (Longitude)</th>
                <th>వేగం (Speed)</th>
                <th>స్థితి (Dignity)</th>
              </tr>
            </thead>
            <tbody>
              {outcome.planets.map((p) => (
                <tr key={p.id}>
                  <td>
                    <b>{p.name}</b>
                    {p.isRetrograde && <span className="tag retro">వక్రం</span>}
                    {p.isCombust && <span className="tag combust">అస్త</span>}
                  </td>
                  <td>
                    {rashiLabel(p.longitude)}
                    <small className="muted"> · {rashiIndex(p.longitude) + 1}</small>
                  </td>
                  <td>{formatDms(p.longitude)}</td>
                  <td>
                    {p.speed >= 0 ? "+" : ""}
                    {p.speed.toFixed(4)}°/day
                  </td>
                  <td className={`dignity-${p.dignity.toLowerCase()}`}>{p.dignity}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2 style={{ marginTop: 24 }}>భావ స్పష్టం (House Cusps — Placidus)</h2>
          <table>
            <thead>
              <tr>
                <th>భావం (House)</th>
                <th>స్పష్టం (Cusp)</th>
                <th>రాశి (Sign)</th>
              </tr>
            </thead>
            <tbody>
              {outcome.cusps.map((c, i) => (
                <tr key={i}>
                  <td>భావం {i + 1}</td>
                  <td>{formatDms(c)}</td>
                  <td>{rashiLabel(c)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="muted" style={{ marginTop: 12 }}>
            లెక్కించిన సమయం: {formatDate(Date.now(), city.timeZone)} · {city.name}
          </p>
        </>
      )}
    </section>
  );
}
