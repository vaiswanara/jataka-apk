import { Fragment, useState, type FormEvent } from "react";
import { CITIES, cityByKey, getAllCities, type City } from "../engine/cities";
import { computePanchang, type PanchangSnapshot } from "../engine/panchangam";
import { formatClock } from "../lib/format";
import { readAppSettings } from "../lib/settings";
import { calculatePersonBala, type BalaPerson, type PersonBalaResult } from "../lib/bala";
import { rashiIndex } from "../lib/format";
import MapLocationModal from "./MapLocationModal";
import { BUILD_INFO } from "../lib/buildInfo";

type Masa = { name: string; month: string; isAdhika: boolean };
type Row = { date: string; panchang: PanchangSnapshot; masa: string; combustion: string; note: string; balaValues?: [PersonBalaResult | null, PersonBalaResult | null] };
type SavedTable = { name: string; cityKey: string; fromDate: string; toDate: string; rows: Row[]; balaPeople?: [BalaPerson, BalaPerson] };
const STORAGE_KEY = "ejataka-panchanga-tables";

function readTables(): SavedTable[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((table): table is SavedTable => table && typeof table.name === "string" && typeof table.cityKey === "string" && Array.isArray(table.rows));
  } catch { return []; }
}
const dateText = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day)));
};
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const VARA_KEYS = ["Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara"];
const CSV_HEADER = ["Date", "Weekday", "Combustion", "Maasa", "Paksha", "Tithi", "Nakshatra", "Yoga", "Karana", "Sunrise", "1st Tarabala", "1st Chandrabala Number", "2nd Tarabala", "2nd Chandrabala Number", "Notes"];
function csvCell(value: string) { return `"${value.replace(/"/g, '""')}"`; }

export default function PanchangaPage({
  onBack,
  calculateMasa,
  balaPeople,
  embedded = false,
}: {
  onBack?: () => void;
  calculateMasa: (panchang: PanchangSnapshot) => Masa;
  balaPeople: [BalaPerson, BalaPerson];
  embedded?: boolean;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const settings = readAppSettings();
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [cityKey, setCityKey] = useState(settings.defaultCityKey);
  const [showMapModal, setShowMapModal] = useState(false);
  const [allCities, setAllCities] = useState<City[]>(getAllCities);
  const [rows, setRows] = useState<Row[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [tables, setTables] = useState<SavedTable[]>(readTables);
  const [tableName, setTableName] = useState("Panchanga");
  const [tableToLoad, setTableToLoad] = useState("");
  const [activeTable, setActiveTable] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [appliedBalaPeople, setAppliedBalaPeople] = useState<[BalaPerson, BalaPerson] | undefined>();
  const [importInputKey, setImportInputKey] = useState(0);
  const city = cityByKey(cityKey);
  const activeSavedTable = tables.find((table) => table.name === activeTable);
  const displayedBalaPeople = activeSavedTable?.balaPeople ?? appliedBalaPeople;
  const hasAppliedBala = rows.some((row) => row.balaValues !== undefined);

  const persist = (next: SavedTable[]) => {
    setTables(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };
  const generate = (event: FormEvent) => {
    event.preventDefault(); setError(""); setMessage("");
    const start = new Date(`${fromDate}T00:00:00Z`); const end = new Date(`${toDate}T00:00:00Z`);
    if (!fromDate || !toDate || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) { setError("Select a valid From Date and To Date."); return; }
    const count = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
    if (count < 1) { setError("To Date must be on or after From Date."); return; }
    if (count > 366) { setError("Choose a date range of 366 days or less."); return; }
    try {
      const result: Row[] = [];
      for (let offset = 0; offset < count; offset++) {
        const date = new Date(start.getTime() + offset * 86_400_000);
        const year = date.getUTCFullYear(); const month = date.getUTCMonth() + 1; const day = date.getUTCDate();
        const panchang = computePanchang(year, month, day, city.latitude, city.longitude, city.altitude, 1);
        const masa = calculateMasa(panchang);
        const combust = panchang.planets.filter((planet) => ["Venus", "Jupiter"].includes(planet.name) && planet.isCombust).map((planet) => planet.name === "Venus" ? "SK" : "Gu");
        const key = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        result.push({ date: key, panchang, masa: masa.name, combustion: combust.length === 2 ? "SK-Gu Combust" : combust.length ? `${combust[0]} Combust` : "—", note: notes[key] ?? "" });
      }
      setRows(result); setSelectedDates([]); setActiveTable(""); setAppliedBalaPeople(undefined);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to calculate Panchanga for this range."); setRows([]); }
  };
  const loadTable = (name: string) => {
    setActiveTable(name); setMessage("");
    const table = tables.find((item) => item.name === name);
    if (!table) return;
    setTableName(table.name); setCityKey(cityByKey(table.cityKey).key); setFromDate(table.fromDate); setToDate(table.toDate);
    setTableToLoad(table.name);
    setRows(table.rows); setSelectedDates([]); setNotes(Object.fromEntries(table.rows.map((row) => [row.date, row.note ?? ""])));
    setAppliedBalaPeople(table.balaPeople);
  };
  const saveSelectedRows = () => {
    const name = tableName.trim();
    if (!name) { setError("Enter a table name first."); return; }
    const toSave = rows.filter((row) => selectedDates.includes(row.date));
    if (!toSave.length) { setError("Select at least one row to save."); return; }
    const existing = tables.find((item) => item.name === name);
    if (existing && existing.cityKey !== cityKey) { setError(`“${name}” is saved for ${cityByKey(existing.cityKey).name}. Choose that city or use a different table name.`); return; }
    const mergedRows = existing
      ? [...existing.rows.filter((row) => !toSave.some((saved) => saved.date === row.date)), ...toSave].sort((a, b) => a.date.localeCompare(b.date))
      : toSave;
    const savedBalaPeople = appliedBalaPeople ?? existing?.balaPeople;
    const nextTable: SavedTable = { name, cityKey, fromDate: mergedRows[0].date, toDate: mergedRows[mergedRows.length - 1].date, rows: mergedRows, ...(savedBalaPeople ? { balaPeople: savedBalaPeople } : {}) };
    persist(existing ? tables.map((item) => item.name === name ? nextTable : item) : [...tables, nextTable]);
    setActiveTable(name); setTableToLoad(name); setRows(mergedRows); setSelectedDates([]); setMessage(`Saved ${toSave.length} selected row(s) to “${name}”.`); setError("");
  };
  const deleteSelectedRows = () => {
    if (!selectedDates.length) { setError("Select at least one row to delete."); return; }
    const remaining = rows.filter((row) => !selectedDates.includes(row.date));
    if (activeTable) {
      if (remaining.length) {
        const updated = { ...tables.find((item) => item.name === activeTable)!, rows: remaining, fromDate: remaining[0].date, toDate: remaining[remaining.length - 1].date };
        persist(tables.map((item) => item.name === activeTable ? updated : item));
      } else {
        persist(tables.filter((item) => item.name !== activeTable)); setActiveTable(""); setTableName("Panchanga"); setTableToLoad("");
      }
    }
    setRows(remaining); setSelectedDates([]); setNotes((old) => Object.fromEntries(Object.entries(old).filter(([date]) => !selectedDates.includes(date)))); setMessage(`Deleted ${selectedDates.length} selected row(s).`); setError("");
  };
  const deleteTable = () => {
    if (!activeTable) { setError("Select a saved table to delete."); return; }
    if (!window.confirm(`Delete the saved table “${activeTable}”? This cannot be undone.`)) return;
    persist(tables.filter((item) => item.name !== activeTable)); setRows([]); setSelectedDates([]); setNotes({}); setActiveTable(""); setTableName("Panchanga"); setTableToLoad(""); setMessage("Table deleted."); setError("");
  };
  const duplicateTable = () => {
    const source = tables.find((item) => item.name === activeTable);
    if (!source) { setError("Select a saved table to duplicate."); return; }
    let copyName = `${source.name} Copy`;
    let suffix = 2;
    while (tables.some((item) => item.name === copyName)) copyName = `${source.name} Copy ${suffix++}`;
    const duplicate: SavedTable = { ...source, name: copyName, rows: source.rows.map((row) => ({ ...row })), ...(source.balaPeople ? { balaPeople: source.balaPeople.map((person) => ({ ...person })) as [BalaPerson, BalaPerson] } : {}) };
    persist([...tables, duplicate]);
    setActiveTable(copyName); setTableName(copyName); setTableToLoad(copyName); setRows(duplicate.rows); setSelectedDates([]);
    setNotes(Object.fromEntries(duplicate.rows.map((row) => [row.date, row.note ?? ""])));
    setMessage(`Duplicated table as “${copyName}”.`); setError("");
  };
  const applyBala = () => {
    if (!balaPeople.some((person) => person.nakshatra && person.pada)) { setError("Please select Nakshatra and Pada for at least one person in Muhurtha setup."); return; }
    const nextRows = rows.map((row) => {
      const moonLongitude = row.panchang.planets.find((planet) => planet.name === "Moon")?.longitude ?? 0;
      const values = balaPeople.map((person) => calculatePersonBala(person, row.panchang.nakshatra.index, rashiIndex(moonLongitude))) as [PersonBalaResult | null, PersonBalaResult | null];
      return { ...row, balaValues: values };
    });
    setRows(nextRows); setAppliedBalaPeople(balaPeople.map((person) => ({ ...person })) as [BalaPerson, BalaPerson]);
    if (activeTable) {
      const updatedTables = tables.map((table) => table.name === activeTable ? { ...table, rows: nextRows, balaPeople: balaPeople.map((person) => ({ ...person })) as [BalaPerson, BalaPerson] } : table);
      persist(updatedTables);
      setMessage("Calculated Tarabala and Chandrabala, and saved to this table.");
    } else setMessage("Calculated Tarabala and Chandrabala. Click 'Save Selected Rows' to persist in table.");
    setError("");
  };
  const renameTable = () => {
    const name = tableName.trim();
    if (!activeTable || !name) { setError("Select a table and enter its new name."); return; }
    if (tables.some((item) => item.name === name && item.name !== activeTable)) { setError("A table with that name already exists."); return; }
    persist(tables.map((item) => item.name === activeTable ? { ...item, name } : item)); setActiveTable(name); setTableToLoad(name); setMessage(`Renamed table to “${name}”.`); setError("");
  };
  const exportTables = () => {
    const table = tables.find((item) => item.name === activeTable);
    if (!table) { setError("Load a saved table before exporting CSV."); return; }
    const lines = [CSV_HEADER.map(csvCell).join(",")];
    for (const row of table.rows) {
      const weekdayIndex = new Date(`${row.date}T00:00:00Z`).getUTCDay();
      const values = [row.date, WEEKDAYS[weekdayIndex], row.combustion, row.masa, row.panchang.tithi.index <= 15 ? "Shukla" : "Krishna", row.panchang.tithi.name, row.panchang.nakshatra.name, row.panchang.yoga.name, row.panchang.karana.name, formatClock(row.panchang.sunrise, cityByKey(table.cityKey).timeZone), row.balaValues?.[0]?.taraName ?? "", row.balaValues?.[0] ? String(row.balaValues[0].chandraNumber) : "", row.balaValues?.[1]?.taraName ?? "", row.balaValues?.[1] ? String(row.balaValues[1].chandraNumber) : "", row.note ?? ""];
      lines.push(values.map(csvCell).join(","));
    }
    const blob = new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "e-panchanga-tables.csv"; link.click(); URL.revokeObjectURL(url);
    setError(""); setMessage(`Exported “${table.name}” as a readable CSV.`);
  };
  const exportJson = () => {
    const table = tables.find((item) => item.name === activeTable);
    if (!table) { setError("Load a saved table before exporting JSON."); return; }
    const blob = new Blob([JSON.stringify([table], null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "e-panchanga-table.json"; link.click(); URL.revokeObjectURL(url);
    setError(""); setMessage(`Exported “${table.name}” to JSON.`);
  };
  const importJson = async (file?: File) => {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const importedTables = Array.isArray(parsed) ? parsed : (parsed && typeof parsed === "object" && "tables" in parsed && Array.isArray(parsed.tables) ? parsed.tables : null);
      if (!importedTables?.length) throw new Error("This JSON file does not contain saved Panchanga tables.");
      const imported = importedTables.filter((table): table is SavedTable => table && typeof table.name === "string" && getAllCities().some((city) => city.key === table.cityKey) && typeof table.fromDate === "string" && typeof table.toDate === "string" && Array.isArray(table.rows) && table.rows.every((row: Row) => typeof row.date === "string" && row.panchang && typeof row.panchang.sunrise === "number"));
      if (!imported.length || imported.length !== importedTables.length) throw new Error("JSON includes a table with missing or invalid Panchanga data.");
      const importedByName = new Map(imported.map((table) => [table.name, table]));
      const next = [...tables.filter((table) => !importedByName.has(table.name)), ...imported];
      persist(next);
      const first = imported[0];
      setActiveTable(first.name); setTableName(first.name); setTableToLoad(first.name); setCityKey(first.cityKey); setFromDate(first.fromDate); setToDate(first.toDate); setRows(first.rows); setSelectedDates([]); setNotes(Object.fromEntries(first.rows.map((row) => [row.date, row.note]))); setAppliedBalaPeople(first.balaPeople);
      setError(""); setMessage(`Imported ${imported.length} table(s) from JSON. Matching saved tables were replaced.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not import this JSON file."); }
    finally { setImportInputKey((key) => key + 1); }
  };
  const setNote = (date: string, note: string) => {
    setNotes((old) => ({ ...old, [date]: note })); setRows((old) => old.map((row) => row.date === date ? { ...row, note } : row));
  };

  const content = (
    <>
    <section className="panchanga-table-manager" aria-label="Saved Panchanga tables">
      <label className="panchanga-table-name"><span>Table name</span><input value={tableName} onChange={(e) => setTableName(e.target.value)} placeholder="Enter a table name" /></label>
      <div className="panchanga-saved-table-load"><label><span>Load saved table</span><select aria-label="Choose a saved Panchanga table" value={tableToLoad} onChange={(event) => setTableToLoad(event.target.value)}><option value="">Select saved table</option>{tables.map((table) => <option key={table.name} value={table.name}>{table.name}</option>)}</select></label><button type="button" onClick={() => { if (tableToLoad) loadTable(tableToLoad); }} disabled={!tableToLoad}>Load</button></div>
      <div className="panchanga-manager-actions"><button type="button" onClick={saveSelectedRows} disabled={!selectedDates.length}>Save Selected Rows</button><button type="button" onClick={deleteTable} disabled={!activeTable}>Delete Table</button><button type="button" onClick={duplicateTable} disabled={!activeTable}>Duplicate Table</button><button type="button" onClick={renameTable} disabled={!activeTable}>Rename Table</button><button type="button" onClick={exportTables} disabled={!activeTable}>Export CSV</button><button type="button" onClick={exportJson} disabled={!activeTable}>Export JSON</button><button type="button" onClick={() => document.getElementById(`panchanga-json-import-${importInputKey}`)?.click()}>Import JSON</button><input id={`panchanga-json-import-${importInputKey}`} type="file" accept=".json,application/json" hidden onChange={(event) => { void importJson(event.target.files?.[0]); }} /></div>
    </section>
    <form className="panchanga-filters" onSubmit={generate}>
      <label><span>From Date</span><input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} required /></label>
      <label><span>To Date</span><input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} required /></label>
      <label>
        <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>City</span>
          <button
            type="button"
            onClick={() => setShowMapModal(true)}
            style={{
              background: "none",
              border: "none",
              color: "var(--gold)",
              cursor: "pointer",
              fontSize: "10px",
              fontWeight: 700,
            }}
            title="Search place worldwide"
          >
            🔍 Search Place
          </button>
        </span>
        <select
          value={cityKey}
          onChange={(e) => {
            if (e.target.value === "__open_map__") {
              setShowMapModal(true);
            } else {
              setCityKey(e.target.value);
            }
          }}
        >
          <optgroup label="Default Cities">
            {CITIES.map((item) => (
              <option key={item.key} value={item.key}>
                {item.name}
              </option>
            ))}
          </optgroup>
          {allCities.filter((c) => c.isCustom).length > 0 && (
            <optgroup label="Custom Places (Open Maps)">
              {allCities
                .filter((c) => c.isCustom)
                .map((c) => (
                  <option key={c.key} value={c.key}>
                    📍 {c.name}
                  </option>
                ))}
            </optgroup>
          )}
          <option value="__open_map__">🗺️ + Pick on Map...</option>
        </select>
      </label>
      <button className="panchanga-generate" type="submit">Show Panchanga</button>
    </form>
    {error && <p className="error" role="alert">{error}</p>}{message && <p className="panchanga-message" role="status">{message}</p>}
    {rows.length > 0 && <>
      <div className="panchanga-selection-bar"><label><input type="checkbox" aria-label="Select or deselect all rows" checked={selectedDates.length === rows.length} onChange={(event) => setSelectedDates(event.target.checked ? rows.map((row) => row.date) : [])} /> Select all rows</label><span>{selectedDates.length} of {rows.length} selected</span><button type="button" onClick={applyBala}>Apply Tarabala</button><button type="button" className="panchanga-delete-selected" disabled={!selectedDates.length} onClick={deleteSelectedRows}>Delete Selected Rows</button></div>
      <div className="panchanga-table-wrap"><table className="panchanga-table">
        <thead><tr><th className="panchanga-check-cell"><input type="checkbox" aria-label="Select or deselect all rows" checked={selectedDates.length === rows.length} onChange={(event) => setSelectedDates(event.target.checked ? rows.map((row) => row.date) : [])} /></th>{["Date", "Week_Day", "Sk-Gu_Combst", "Maasa", "Paksha-Tithi", "Nakshatra", "Yoga", "Karana", "Sunrise", ...(hasAppliedBala && displayedBalaPeople ? displayedBalaPeople.flatMap((person, index) => person.nakshatra && person.pada ? [`${index === 0 ? "1st" : "2nd"} Tarabala`, `${index === 0 ? "1st" : "2nd"} Chandrabala`] : []) : []), "Notes"].map((title) => <th key={title}>{title}</th>)}</tr></thead>
        <tbody>{rows.map(({ date, panchang, masa, combustion, balaValues }) => {
          const weekdayIndex = new Date(`${date}T00:00:00Z`).getUTCDay(); const weekday = WEEKDAYS[weekdayIndex];
          const auspicious = {
            masa: settings.panchanga.masa.includes(masa.startsWith("Adhika ") ? "Adhika" : masa),
            vara: settings.panchanga.vara.includes(VARA_KEYS[weekdayIndex]),
            tithi: settings.panchanga.tithi.includes(panchang.tithi.index),
            nakshatra: settings.panchanga.nakshatra.includes(panchang.nakshatra.index),
            yoga: settings.panchanga.yoga.includes(panchang.yoga.index),
            karana: settings.panchanga.karana.includes(panchang.karana.name),
          };
          const rowHasRed = !Object.values(auspicious).every(Boolean) || combustion !== "—";
          const paksha = panchang.tithi.index <= 15 ? "Shukla" : "Krishna";
          const balas = hasAppliedBala ? balaValues ?? [] : [];
          return <tr key={date}>
            <td className="panchanga-check-cell"><input type="checkbox" aria-label={`Select ${date}`} checked={selectedDates.includes(date)} onChange={(event) => setSelectedDates((current) => event.target.checked ? [...current, date] : current.filter((item) => item !== date))} /></td>
            <td className={`panchanga-date ${rowHasRed ? "" : "date-auspicious"}`}>{dateText(date)}</td><td className={auspicious.vara ? "value-auspicious" : "value-inauspicious"}>{weekday}</td>
            <td className={combustion !== "—" ? "value-inauspicious" : ""}>{combustion}</td><td className={auspicious.masa ? "value-auspicious" : "value-inauspicious"}>{masa}</td>
            <td className={auspicious.tithi ? "value-auspicious" : "value-inauspicious"}>{paksha} {panchang.tithi.name}</td><td className={auspicious.nakshatra ? "value-auspicious" : "value-inauspicious"}>{panchang.nakshatra.name}</td>
            <td className={auspicious.yoga ? "value-auspicious" : "value-inauspicious"}>{panchang.yoga.name}</td><td className={auspicious.karana ? "value-auspicious" : "value-inauspicious"}>{panchang.karana.name}</td>
            <td>{formatClock(panchang.sunrise, city.timeZone)}</td>{hasAppliedBala && displayedBalaPeople?.map((person, index) => person.nakshatra && person.pada ? <Fragment key={`${date}-bala-${index}`}><td className={balas[index]?.taraGood ? "value-auspicious" : "value-inauspicious"}>{balas[index]?.taraName ?? "—"}</td><td className={balas[index]?.chandraGood ? "value-auspicious" : "value-inauspicious"}>{balas[index]?.chandraNumber ?? "—"}</td></Fragment> : null)}<td><input className="panchanga-note" aria-label={`Notes for ${date}`} value={notes[date] ?? ""} onChange={(e) => setNote(date, e.target.value)} /></td>
          </tr>;
        })}</tbody>
      </table></div>
    </>}

    <MapLocationModal
      isOpen={showMapModal}
      onClose={() => setShowMapModal(false)}
      onSelectCity={(newKey) => {
        setAllCities(getAllCities());
        setCityKey(newKey);
      }}
      currentCity={city}
    />
    </>
  );

  if (embedded) {
    return <div className="muhurtha-embedded-tab-content">{content}</div>;
  }

  return (
    <section className="panel muhurtha-shell panchanga-shell">
      <div className="page-header muhurtha-page-header">
        <div className="muhurtha-title-actions">
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <img
              src="./logo.png"
              alt="e-Muhurtha"
              style={{
                height: "42px",
                width: "42px",
                borderRadius: "8px",
                objectFit: "contain",
              }}
            />
            <div>
              <span className="eyebrow">Astrology Dashboard</span>
              <h1>e-Panchanga</h1>
            </div>
          </div>
          {onBack && (
            <button className="settings-back" type="button" onClick={onBack}>
              ← e-Muhurtha
            </button>
          )}
        </div>
      </div>
      {content}
      <footer
        className="app-footer"
        style={{
          marginTop: "28px",
          padding: "16px 8px 8px",
          borderTop: "1px solid var(--border)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          fontSize: "11px",
          color: "var(--muted)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <img src="./logo.png" alt="e-Muhurtha" style={{ height: "18px", width: "18px", objectFit: "contain", borderRadius: "4px" }} />
          <strong style={{ color: "var(--text)" }}>e-Panchanga</strong>
          <span>• Vedic Astrology Suite</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span>Git Build:</span>
          <a
            href={`https://github.com/vaiswanara/e-muhurtha/commit/${BUILD_INFO.commit}`}
            target="_blank"
            rel="noreferrer"
            style={{ color: "var(--gold)", textDecoration: "none", fontWeight: 700 }}
            title="View commit on GitHub"
          >
            #{BUILD_INFO.build} ({BUILD_INFO.commit})
          </a>
          <span>• {BUILD_INFO.date}</span>
        </div>
      </footer>
    </section>
  );
}
