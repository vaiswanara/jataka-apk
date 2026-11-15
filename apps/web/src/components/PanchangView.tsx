import { useMemo, useState } from "react";
import {
  AYANAMSHAS,
  computePanchang,
  type AyanamshaMode,
  type PanchangSnapshot,
} from "../engine/panchangam";
import { CITIES, cityByKey } from "../engine/cities";
import { formatClock, rashiLabel, todayIso } from "../lib/format";

export default function PanchangView() {
  const [cityKey, setCityKey] = useState("hyderabad");
  const [ayanamsha, setAyanamsha] = useState<AyanamshaMode>(1);
  const [dateStr, setDateStr] = useState(() => todayIso("Asia/Kolkata"));

  const city = cityByKey(cityKey);

  const outcome = useMemo<
    { data: PanchangSnapshot; error?: undefined } | { data?: undefined; error: string }
  >(() => {
    const [y, m, d] = dateStr.split("-").map(Number);
    if (!y || !m || !d) return { error: "దయచేసి చెల్లిన తేదీ ఎంచుకోండి." };
    try {
      return {
        data: computePanchang(
          y,
          m,
          d,
          city.latitude,
          city.longitude,
          city.altitude,
          ayanamsha,
        ),
      };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  }, [dateStr, city, ayanamsha]);

  const angas = outcome.data
    ? [outcome.data.tithi, outcome.data.nakshatra, outcome.data.yoga, outcome.data.karana]
    : [];
  const angaLabels = ["తిథి (Tithi)", "నక్షత్రం (Nakshatra)", "యోగం (Yoga)", "కరణం (Karana)"];

  return (
    <>
      <section className="panel">
        <h2>దిన పంచాంగం (Daily Panchangam)</h2>
        <p className="hint">
          సూర్యోదయం ఆధారిత (Udaya Tithi) ఉచ్చ స్థాయి గణన — ఎంచుకున్న నగరానికి, తేదీకి.
        </p>

        <div className="controls">
          <div className="field">
            <label htmlFor="pc-city">నగరం (City)</label>
            <select
              id="pc-city"
              value={cityKey}
              onChange={(e) => setCityKey(e.target.value)}
            >
              {CITIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.name} ({c.telugu})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="pc-date">తేదీ (Date)</label>
            <input
              id="pc-date"
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="pc-ayan">అయనాంశ (Ayanamsha)</label>
            <select
              id="pc-ayan"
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

        {outcome.error && <div className="error">⚠️ {outcome.error}</div>}

        {outcome.data && (
          <>
            <div className="cards">
              <Card label="సూర్యోదయం (Sunrise)" value={formatClock(outcome.data.sunrise, city.timeZone)} />
              <Card label="సూర్యాస్తమయం (Sunset)" value={formatClock(outcome.data.sunset, city.timeZone)} />
              <Card label="వారం (Vara)" value={outcome.data.vara} />
              <Card
                label="లగ్నం (Ascendant)"
                value={rashiLabel(outcome.data.ascendant)}
                sub={`Ayanamsha ${outcome.data.ayanamsha.toFixed(4)}°`}
              />
            </div>

            <h2 style={{ marginTop: 24 }}>పంచ అంగాలు (The Five Limbs)</h2>
            <table>
              <thead>
                <tr>
                  <th>అంగం</th>
                  <th>క్రమం</th>
                  <th>పేరు</th>
                  <th>ముగింపు సమయం (Ends at)</th>
                </tr>
              </thead>
              <tbody>
                {angas.map((a, i) => (
                  <tr key={angaLabels[i]}>
                    <td>{angaLabels[i]}</td>
                    <td>{a.index}</td>
                    <td>{a.name}</td>
                    <td>{formatClock(a.end, city.timeZone)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h2 style={{ marginTop: 24 }}>ముహూర్తాలు (Muhurats)</h2>
            <table>
              <thead>
                <tr>
                  <th>కాలం</th>
                  <th>ప్రారంభం (Start)</th>
                  <th>ముగింపు (End)</th>
                </tr>
              </thead>
              <tbody>
                {outcome.data.muhurats.map((m) => (
                  <tr key={m.name}>
                    <td>{m.name}</td>
                    <td>{formatClock(m.start, city.timeZone)}</td>
                    <td>{formatClock(m.end, city.timeZone)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </section>
    </>
  );
}

function Card({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card">
      <span className="label">{label}</span>
      <span className="value">
        {value}
        {sub && <small>{sub}</small>}
      </span>
    </div>
  );
}
