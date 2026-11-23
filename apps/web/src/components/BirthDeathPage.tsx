import { useRef, useState, type FormEvent } from "react";
import { Settings } from "lucide-react";
import { getAllCities, type City } from "../engine/cities";
import { BIRTH_CONDITIONS_EVENT, DEATH_CONDITIONS_EVENT,
  BIRTH_CONDITION_GROUPS, BIRTH_CUSTOM_FIELD_GROUPS, BIRTH_DOSHA_FILTERS,
  previewBirthRule, readBirthDoshaChecks, resolveBirthConditions, saveBirthDoshaChecks, supportsBirthRule,
  type BirthDeathEvent, type BirthDoshaChecks } from "../lib/birthSearchConditions";
import { checkDeathTime, MAX_BIRTH_SEARCH_DAYS, searchBirthTimes, type BirthTimeWindow } from "../lib/birthTimeSearch";
import { localDate, shiftIsoDate } from "../lib/calendarToolMath";
import { todayIso } from "../lib/format";
import { formatRashiName } from "../lib/settings";
import { bhavaRuleConflict } from "../lib/sunriseBhavaRules";
import { readCustomRules, type FinderCustomRule } from "../lib/sunriseCustomRules";
import { readFinderOverrides, saveFinderOverrides, type FinderConditionOverrides } from "../lib/sunriseFinderConditions";
import FinderBhavaSettings from "./FinderBhavaSettings";
import FinderConditionGroups from "./FinderConditionGroups";
import FinderCustomRuleSettings from "./FinderCustomRuleSettings";
import "../styles/sunriseMuhurtha.css";
import "../styles/birthDeath.css";

const displayDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });

function useEventConditions(event: BirthDeathEvent, clearResult: () => void) {
  const [overrides, setOverrides] = useState(() => readFinderOverrides(event));
  const [doshaChecks, setDoshaChecks] = useState(() => readBirthDoshaChecks(event));
  const [saveFailed, setSaveFailed] = useState(false);
  const [doshaSaveFailed, setDoshaSaveFailed] = useState(false);
  const conditions = resolveBirthConditions(overrides, event);
  const customRules = (overrides.customRules ?? []).filter(supportsBirthRule);
  const conflict = bhavaRuleConflict(conditions.bhavaRules);

  function changeConditions(changes: FinderConditionOverrides) {
    const next = { ...overrides, ...changes, options: { ...overrides.options, ...changes.options } };
    setOverrides(next);
    setSaveFailed(!saveFinderOverrides(event, next));
    clearResult();
  }

  function changeDoshaCheck(key: keyof BirthDoshaChecks, enabled: boolean) {
    const next = { ...doshaChecks, [key]: enabled };
    setDoshaChecks(next);
    setDoshaSaveFailed(!saveBirthDoshaChecks(event, next));
    clearResult();
  }

  return { conditions, customRules, conflict, changeConditions, changeDoshaCheck, doshaChecks,
    saveFailed: saveFailed || doshaSaveFailed, searchOptions: { ...overrides, ...doshaChecks, customRules } };
}

function EventConditions({ event, date, city, settings, busy }: {
  event: BirthDeathEvent;
  date: string;
  city?: City;
  settings: ReturnType<typeof useEventConditions>;
  busy?: boolean;
}) {
  const { conditions, customRules, conflict, changeConditions, changeDoshaCheck, doshaChecks, saveFailed } = settings;
  const [copyMessage, setCopyMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogTitle = `${event}-conditions-title`;
  const title = event === BIRTH_CONDITIONS_EVENT ? "Birth (C-Section)" : "Death Time Checker";

  function copyFinderRules() {
    const copies = readCustomRules().filter((rule) => supportsBirthRule(rule) && !customRules.some((existing) =>
      existing.id === rule.id || existing.name.toLowerCase() === rule.name.toLowerCase()));
    if (copies.length) changeConditions({ customRules: [...customRules, ...copies.map((rule) => ({ ...rule, events: [] }))] });
    setCopyMessage(copies.length
      ? `Copied ${copies.length} ${copies.length === 1 ? "condition" : "conditions"}. Select the conditions you want to apply.`
      : "No new compatible conditions to copy.");
  }

  async function preview(rule: FinderCustomRule, date: string, time: string) {
    if (!city) throw new Error("Select the event location first.");
    return previewBirthRule(rule, date, time, city);
  }

  return <>
    <button className="finder-gear" type="button" aria-label={`${title} search conditions`} title="Search conditions"
      aria-haspopup="dialog" disabled={busy} onClick={() => {
        setCopyMessage("");
        dialog.current?.showModal();
      }}>
      <Settings size={22} aria-hidden="true" />
    </button>
    <dialog ref={dialog} className="finder-condition-dialog" aria-labelledby={dialogTitle}>
      <div className="finder-condition-content">
        <h2 id={dialogTitle}>Search Conditions</h2>
        <p>{title}</p>
        <p>Choose the conditions to apply. Sunrise filters use the Panchanga at local sunrise.</p>
        {saveFailed && <p role="status">Browser storage is unavailable. Changes apply until this page is closed.</p>}
        {conflict && <p className="finder-error" role="alert">{conflict}</p>}
        <details className="finder-condition-group" open={event === BIRTH_CONDITIONS_EVENT}>
          <summary>Birth Doshas <span>{BIRTH_DOSHA_FILTERS.filter(({ key }) => doshaChecks[key]).length} / {BIRTH_DOSHA_FILTERS.length} enabled</span></summary>
          {BIRTH_DOSHA_FILTERS.map(({ key, label }) => <label key={key}>
            <input type="checkbox" checked={doshaChecks[key]}
              onChange={(change) => changeDoshaCheck(key, change.target.checked)} />
            {label}
          </label>)}
        </details>
        <FinderConditionGroups groups={BIRTH_CONDITION_GROUPS} conditions={conditions} onChange={changeConditions} />
        <FinderBhavaSettings selections={conditions.bhavaRules} onChange={(key, selection) =>
          changeConditions({ bhavaRules: { ...conditions.bhavaRules, [key]: selection } })} />
        <FinderCustomRuleSettings rules={customRules} event={event} date={date}
          placeLabel={city?.name ?? "event location"} fieldGroups={BIRTH_CUSTOM_FIELD_GROUPS}
          previewNote="Uses local sunrise Panchanga and the chart at the entered event time."
          extraAction={{ label: "Copy from Muhurtha Finder", onClick: copyFinderRules }}
          onSave={(rules) => changeConditions({ customRules: rules })} onPreview={preview} />
        {copyMessage && <p role="status">{copyMessage}</p>}
      </div>
      <form method="dialog" className="finder-condition-footer">
        <button type="submit">Done</button>
      </form>
    </dialog>
  </>;
}

function BirthResults({ matches, city }: { matches: BirthTimeWindow[]; city: City }) {
  const clock = new Intl.DateTimeFormat("en-IN", {
    timeZone: city.timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  return <section aria-labelledby="birth-results-title" className="finder-panel">
    <h2 id="birth-results-title">Times matching your search conditions</h2>
    <p role="status">{matches.length
      ? `${matches.length} matching ${matches.length === 1 ? "window" : "windows"} in ${city.name} (${city.timeZone}).`
      : `No times match your search conditions in the selected range for ${city.name}.`}</p>
    {matches.length > 0 && <div className="birth-results-table">
      <table aria-labelledby="birth-results-title">
        <thead><tr>
          <th scope="col">Date</th><th scope="col">From</th><th scope="col">Until</th>
          <th scope="col">Lagna</th><th scope="col">Nakshatra</th><th scope="col">Pada</th>
        </tr></thead>
        <tbody>{matches.map(({ date, start, end, lagna, nakshatra, pada }) =>
          <tr key={start}>
            <th scope="row">{displayDate.format(Date.parse(`${date}T00:00:00Z`))}</th>
            <td>{clock.format(start)}</td>
            <td>{clock.format(end)}{localDate(end, city) !== date && " (+1 day)"}</td>
            <td>{formatRashiName(lagna, "sanskrit")}</td><td>{nakshatra}</td><td>{pada}</td>
          </tr>)}</tbody>
      </table>
    </div>}
  </section>;
}

function BirthTimeSearch({ cities }: { cities: City[] }) {
  const [placeKey, setPlaceKey] = useState("bengaluru");
  const [from, setFrom] = useState(() => todayIso("Asia/Kolkata"));
  const [to, setTo] = useState(from);
  const [earliest, setEarliest] = useState("");
  const [latest, setLatest] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ matches: BirthTimeWindow[]; city: City }>();
  const city = cities.find(({ key }) => key === placeKey);
  const maxTo = from && shiftIsoDate(from, MAX_BIRTH_SEARCH_DAYS - 1);

  function clearResult() {
    setResult(undefined);
    setError("");
  }

  const settings = useEventConditions(BIRTH_CONDITIONS_EVENT, clearResult);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!city) return;
    setBusy(true);
    setError("");
    setResult(undefined);
    setProgress("Checking dates…");
    try {
      const matches = await searchBirthTimes({ from, to, city, earliest, latest,
        conditions: settings.searchOptions,
      }, (done, total) =>
        setProgress(`Checked ${done} of ${total} ${total === 1 ? "date" : "dates"}.`));
      setResult({ matches, city });
    } catch (error) {
      setError(error instanceof Error ? error.message : "The search could not be completed.");
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  return <section aria-labelledby="birth-search-title">
    <div className="birth-death-section-header">
      <h2 id="birth-search-title">Birth Time Search</h2>
      <EventConditions event={BIRTH_CONDITIONS_EVENT} date={from} city={city} settings={settings} busy={busy} />
    </div>
    <form className="finder-panel" onSubmit={search} onChange={clearResult}>
      <p>For a planned C-section, use only dates and times approved by the obstetric team. A procedure start time and the actual birth time can differ.</p>
      <fieldset className="finder-form-row birth-date-row" aria-label="Date range and event location" disabled={busy}>
        <label>From Date
          <input type="date" required value={from} onChange={(event) => {
            const next = event.target.value;
            if (next && (to < next || to > shiftIsoDate(next, MAX_BIRTH_SEARCH_DAYS - 1))) setTo(next);
            setFrom(next);
          }} />
        </label>
        <label>To Date
          <input type="date" required min={from || undefined} max={maxTo || undefined} value={to}
            onChange={(event) => setTo(event.target.value)} />
        </label>
        <label>Birth Place
          <select required value={placeKey} onChange={(event) => setPlaceKey(event.target.value)}>
            {cities.map((city) => <option key={city.key} value={city.key}>{city.name}</option>)}
          </select>
        </label>
      </fieldset>
      <fieldset className="finder-form-row birth-hours-row" aria-label="Daily local time limits"
        aria-describedby="birth-hours-note" disabled={busy}>
        <label>Earliest Time (optional)
          <input type="time" value={earliest} onChange={(event) => setEarliest(event.target.value)} />
        </label>
        <label>Latest Time (optional)
          <input type="time" value={latest} onChange={(event) => setLatest(event.target.value)} />
        </label>
        <button type="submit">{busy ? "Checking Times…" : "Find Times"}</button>
      </fieldset>
      <p id="birth-hours-note">Times are local to the selected place and apply to each date. Blank limits use the start or end of the day.</p>
      {error && <p className="finder-error" role="alert">{error}</p>}
      {progress && <p className="finder-progress" role="status">{progress}</p>}
    </form>
    {result && <BirthResults {...result} />}
  </section>;
}

function DeathTimeResult({ result, city }: { result: ReturnType<typeof checkDeathTime>; city: City }) {
  return <section className="death-time-result" aria-labelledby="death-result-title">
    <h3 id="death-result-title" className="death-section-title">Panchanga at the Recorded Time</h3>
    <p>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "medium", timeZone: city.timeZone }).format(result.instant)} · {city.name}</p>
    <dl>
      <div><dt>Lunar Day (Tithi)</dt><dd>{result.tithi.name} ({result.tithi.paksha === "Shukla" ? "Waxing" : "Waning"})</dd></div>
      <div><dt>Weekday from Local Sunrise (Vara)</dt><dd>{result.vara ?? "Local sunrise unavailable"}</dd></div>
      <div><dt>Lunar Mansion (Nakshatra)</dt><dd>{result.nakshatra}</dd></div>
      <div><dt>Quarter (Pada)</dt><dd>{result.pada}</dd></div>
      <div><dt>Yoga</dt><dd>{result.yoga}</dd></div>
      <div><dt>Karana</dt><dd>{result.karana}</dd></div>
      <div><dt>Ascendant (Lagna)</dt><dd>{formatRashiName(result.lagna, "sanskrit")}</dd></div>
    </dl>

    {/* Combined Dosha Summary Card */}
    <div className={`death-combined-box severity-${result.combinedDosha.severity.toLowerCase()}`}>
      <div className="death-combined-header">
        <h4>Combined Dosha Analysis</h4>
        <span className={`death-severity-badge severity-${result.combinedDosha.severity.toLowerCase()}`}>
          {result.combinedDosha.severity} Severity ({result.combinedDosha.totalCount} active)
        </span>
      </div>
      {result.combinedDosha.activeDoshas.length > 0 ? (
        <div className="death-active-tags">
          {result.combinedDosha.activeDoshas.map((d) => (
            <span key={d} className="death-tag">{d}</span>
          ))}
        </div>
      ) : (
        <p className="death-no-dosha">No major traditional death-time doshas detected for this moment.</p>
      )}
    </div>

    {/* Special Panchanga Yogas */}
    <h3 className="death-section-title">Special Panchanga Yogas</h3>
    <div className="death-doshas-grid">
      <div className={`death-dosha-card ${result.triPushkara ? "has-dosha" : "no-dosha"}`}>
        <div className="death-dosha-card-header">
          <strong>Tri Pushkara Yoga</strong>
          <span className={`death-status-badge ${result.triPushkara ? "status-applies" : "status-none"}`}>
            {result.triPushkara ? "Applies" : "Does not apply"}
          </span>
        </div>
        <p className="death-dosha-desc">
          Combination of Surya / Kuja / Shani weekday (Ravivara, Mangalavara, Shanivara) + Bhadra Tithi (2, 7, 12) + Tripada Nakshatra.
          {result.triPushkara && " Events occurring in this yoga tend to repeat 3 times if proper shanti is not performed."}
        </p>
        {result.triPushkara && (
          <div className="death-dosha-shanti">
            <strong>Traditional Remedy:</strong> Triloha daana (Gold, Silver, Copper), Tila daana, Rudrabhisheka, and feeding of Brahmanas.
          </div>
        )}
      </div>

      <div className={`death-dosha-card ${result.dwiPushkara ? "has-dosha" : "no-dosha"}`}>
        <div className="death-dosha-card-header">
          <strong>Dwi Pushkara Yoga</strong>
          <span className={`death-status-badge ${result.dwiPushkara ? "status-applies" : "status-none"}`}>
            {result.dwiPushkara ? "Applies" : "Does not apply"}
          </span>
        </div>
        <p className="death-dosha-desc">
          Combination of Surya / Kuja / Shani weekday (Ravivara, Mangalavara, Shanivara) + Bhadra Tithi (2, 7, 12) + Dwipada Nakshatra.
          {result.dwiPushkara && " Events occurring in this yoga tend to repeat twice if proper shanti is not performed."}
        </p>
        {result.dwiPushkara && (
          <div className="death-dosha-shanti">
            <strong>Traditional Remedy:</strong> Go-daana (Cow offering), Kamsya patra daana (ghee in bronze vessel), Navagraha homa.
          </div>
        )}
      </div>
    </div>

    {/* Traditional Death-Time Checks */}
    <h3 className="death-section-title">Traditional Death-Time Checks &amp; Remedies</h3>
    <div className="death-doshas-grid">
      <div className={`death-dosha-card ${result.dhanishtaPanchaka ? "has-dosha" : "no-dosha"}`}>
        <div className="death-dosha-card-header">
          <strong>Dhanishta Panchaka</strong>
          <span className={`death-status-badge ${result.dhanishtaPanchaka ? "status-applies" : "status-none"}`}>
            {result.dhanishtaPanchaka ? "Applies" : "Does not apply"}
          </span>
        </div>
        <p className="death-dosha-desc">
          Dhanishta 3rd quarter to Revati 4th quarter (Dhanishta, Shatabhisha, P.Bhadra, U.Bhadra, Revati).
          {result.dhanishtaPanchaka && ` ${result.nakshatra}, quarter ${result.pada}, falls within Dhanishta Panchaka.`}
        </p>
        {result.dhanishtaPanchaka && (
          <div className="death-dosha-shanti">
            <strong>Remedy Period:</strong> {result.panchakaDuration}. Puttali dahana rite, temporary home vacation (Gruha tyaga), and ghee lamp offering.
          </div>
        )}
      </div>

      <div className={`death-dosha-card ${result.tripadaNakshatra ? "has-dosha" : "no-dosha"}`}>
        <div className="death-dosha-card-header">
          <strong>Tripada Nakshatra Dosha</strong>
          <span className={`death-status-badge ${result.tripadaNakshatra ? "status-applies" : "status-none"}`}>
            {result.tripadaNakshatra ? "Applies" : "Does not apply"}
          </span>
        </div>
        <p className="death-dosha-desc">
          Nakshatras with 3 quarters in one rasi and 1 quarter in adjacent rasi (Krittika, Punarvasu, U.Phalguni, Vishakha, U.Ashadha, P.Bhadrapada).
        </p>
        {result.tripadaNakshatra && (
          <div className="death-dosha-shanti">
            <strong>Remedy Period:</strong> 3 to 6 months temporary home vacation, Tripada Shanti homa, clothes and sesame offering.
          </div>
        )}
      </div>

      <div className={`death-dosha-card ${result.dwipadaNakshatra ? "has-dosha" : "no-dosha"}`}>
        <div className="death-dosha-card-header">
          <strong>Dwipada Nakshatra Dosha</strong>
          <span className={`death-status-badge ${result.dwipadaNakshatra ? "status-applies" : "status-none"}`}>
            {result.dwipadaNakshatra ? "Applies" : "Does not apply"}
          </span>
        </div>
        <p className="death-dosha-desc">
          Nakshatras with 2 quarters in one rasi and 2 quarters in adjacent rasi (Mrigashira, Chitra, Dhanishta).
        </p>
        {result.dwipadaNakshatra && (
          <div className="death-dosha-shanti">
            <strong>Remedy Period:</strong> 2 to 6 months temporary home vacation, Dwipada Shanti, food donation (Annadaana).
          </div>
        )}
      </div>

      <div className={`death-dosha-card ${result.tithiDosha ? "has-dosha" : "no-dosha"}`}>
        <div className="death-dosha-card-header">
          <strong>Tithi Dosha</strong>
          <span className={`death-status-badge ${result.tithiDosha ? "status-applies" : "status-none"}`}>
            {result.tithiDosha ? "Applies" : "Does not apply"}
          </span>
        </div>
        <p className="death-dosha-desc">
          Rikta Tithis (Chaturthi, Navami, Chaturdashi), Ashtami, and Amavasya are considered inauspicious for death.
        </p>
        {result.tithiDosha && (
          <div className="death-dosha-shanti">
            <strong>Traditional Remedy:</strong> Tithi Shunya Shanti, Tila-patra daana, ghee lamp offering to Lord Yama.
          </div>
        )}
      </div>

      <div className={`death-dosha-card ${result.varaDosha ? "has-dosha" : "no-dosha"}`}>
        <div className="death-dosha-card-header">
          <strong>Vara Dosha</strong>
          <span className={`death-status-badge ${result.varaDosha ? "status-applies" : "status-none"}`}>
            {result.varaDosha ? "Applies" : "Does not apply"}
          </span>
        </div>
        <p className="death-dosha-desc">
          Ravivara (Surya), Mangalavara (Kuja), and Shanivara (Shani) are classified as Krura Varas for death.
        </p>
        {result.varaDosha && (
          <div className="death-dosha-shanti">
            <strong>Traditional Remedy:</strong> Navagraha Shanti for the respective planetary lord, oil offering (Taila daana).
          </div>
        )}
      </div>

      <div className={`death-dosha-card ${result.nakshatraDosha ? "has-dosha" : "no-dosha"}`}>
        <div className="death-dosha-card-header">
          <strong>Krura / Ugra Nakshatra Dosha</strong>
          <span className={`death-status-badge ${result.nakshatraDosha ? "status-applies" : "status-none"}`}>
            {result.nakshatraDosha ? "Applies" : "Does not apply"}
          </span>
        </div>
        <p className="death-dosha-desc">
          Bharani, Krittika, Ardra, Ashlesha, Magha, Pubba, Vishakha, Jyeshtha, Mula, P.Ashadha, Shatabhisha, P.Bhadra.
        </p>
        {result.nakshatraDosha && (
          <div className="death-dosha-shanti">
            <strong>Traditional Remedy:</strong> Nakshatra Japa Shanti, Nakshatra Sukta recitation, wheat and sesame offering.
          </div>
        )}
      </div>
    </div>

    {result.passed !== null && <p role="status"><strong>Enabled Search Conditions</strong> · {result.passed
      ? "All conditions match" : "One or more conditions did not match"}</p>}
    <p className="death-time-note">These classifications are for the study of traditional practices only. They do not establish that a future death or harm to family members will occur.</p>
  </section>;
}

function DeathTimeChecker({ cities }: { cities: City[] }) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [placeKey, setPlaceKey] = useState("bengaluru");
  const [result, setResult] = useState<ReturnType<typeof checkDeathTime>>();
  const [error, setError] = useState("");
  const city = cities.find(({ key }) => key === placeKey);
  const settings = useEventConditions(DEATH_CONDITIONS_EVENT, clearResult);

  function clearResult() {
    setResult(undefined);
    setError("");
  }

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearResult();
    if (!city) return;
    try {
      setResult(checkDeathTime(date, time, city, settings.searchOptions));
    } catch (error) {
      setError(error instanceof Error ? error.message : "The time check could not be completed.");
    }
  }

  return <details className="finder-panel death-time-checker">
    <summary>Death Time Checker</summary>
    <div className="birth-death-section-header">
      <p>Enter the recorded date, time, and place of death.</p>
      <EventConditions event={DEATH_CONDITIONS_EVENT} date={date || todayIso(city?.timeZone ?? "Asia/Kolkata")}
        city={city} settings={settings} />
    </div>
    <form aria-label="Death Time Checker" onSubmit={check} onChange={clearResult}>
      <fieldset className="finder-form-row birth-date-row" aria-label="Recorded death date, time, and place">
        <label>Date of Death
          <input type="date" required value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
        <label>Time of Death
          <input type="time" required step="1" value={time} onChange={(event) => setTime(event.target.value)} />
        </label>
        <label>Place of Death
          <select required value={placeKey} onChange={(event) => setPlaceKey(event.target.value)}>
            {cities.map((city) => <option key={city.key} value={city.key}>{city.name}</option>)}
          </select>
        </label>
        <button type="submit">Check Time</button>
      </fieldset>
    </form>
    {error && <p className="finder-error" role="alert">{error}</p>}
    {result && city && <DeathTimeResult result={result} city={city} />}
  </details>;
}

export default function BirthDeathPage() {
  const [cities] = useState(getAllCities);
  return <main className="sunrise-finder is-embedded birth-death-page">
    <header><h1>Birth &amp; Death</h1></header>
    <BirthTimeSearch cities={cities} />
    <DeathTimeChecker cities={cities} />
  </main>;
}
