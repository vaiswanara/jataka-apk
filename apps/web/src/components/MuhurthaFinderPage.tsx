import { useState } from "react";
import { CITIES, cityByKey, getAllCities, type City } from "../engine/cities";
import { readAppSettings } from "../lib/settings";
import { NAKSHATRAS, PADAS, type BalaPerson } from "../lib/bala";
import { EVENT_RULES, type EventType } from "../lib/muhurthaFinder";
import { readEclipseEvents } from "../lib/eclipseCatalog";
import { type CandidateResult, type TimeWindowOption } from "../lib/muhurthaScan";
import { useCalculationWorker } from "../lib/useCalculationWorker";
import MapLocationModal from "./MapLocationModal";
import { BUILD_INFO } from "../lib/buildInfo";

interface MuhurthaFinderPageProps {
  onBack?: () => void;
  onSelectDate: (date: string, cityKey: string, selectedTime?: string) => void;
  balaPeople: [BalaPerson, BalaPerson];
  onBalaPeopleChange: (people: [BalaPerson, BalaPerson]) => void;
  embedded?: boolean;
}

function formatClockShort(ms: number, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleTimeString();
  }
}

function dateLabel(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day)));
}

export default function MuhurthaFinderPage({
  onBack,
  onSelectDate,
  balaPeople,
  onBalaPeopleChange,
  embedded = false,
}: MuhurthaFinderPageProps) {
  const [cityKey, setCityKey] = useState(() => readAppSettings().defaultCityKey);
  const [showMapModal, setShowMapModal] = useState(false);
  const [allCities, setAllCities] = useState<City[]>(getAllCities);
  const city = cityByKey(cityKey);

  const today = new Date().toISOString().slice(0, 10);
  const futureDate = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(futureDate(30));
  const [eventType, setEventType] = useState<EventType>("general");
  const [enableSecondPerson, setEnableSecondPerson] = useState<boolean>(() => Boolean(balaPeople[1]?.nakshatra));
  const [timeWindow, setTimeWindow] = useState<TimeWindowOption>("morning");
  const [filterMode, setFilterMode] = useState<"shuddha_only" | "panchanga_shuddhi" | "all">("shuddha_only");
  const [candidates, setCandidates] = useState<CandidateResult[]>([]);
  const [selectedDateStr, setSelectedDateStr] = useState<string>("");
  const [isScanning, setIsScanning] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [showPersonBala, setShowPersonBala] = useState(false);

  const worker = useCalculationWorker();

  const cancelScanner = () => {
    worker.cancel();
    setIsScanning(false);
    setStatusMessage("Search cancelled.");
  };

  const runScanner = () => {
    const currentSettings = readAppSettings();
    setIsScanning(true);
    setStatusMessage("Preparing Muhurtha search...");
    worker.start({
      type: "muhurtha",
      request: { fromDate, toDate, city, eventType, timeWindow, balaPeople, enableSecondPerson,
        settings: currentSettings, eclipseEvents: readEclipseEvents() },
    }, {
      onProgress: (completed, total) => setStatusMessage(`Scanned ${completed} of ${total} days...`),
      onResult: (reply) => {
        if (reply.type !== "muhurtha") return;
        const results = reply.results;
        setCandidates(results);
        const strictlyGood = results.filter((result) => result.isStrictlyAuspicious);
        setSelectedDateStr((strictlyGood[0] ?? results[0])?.date ?? "");
        setStatusMessage(`Scanned ${results.length} days. Found ${strictlyGood.length} days with 100% Panchanga Shuddhi and Shuddha Lagnas in the chosen window.`);
        setIsScanning(false);
      },
      onError: (message) => {
        setStatusMessage(`Error scanning: ${message}`);
        setIsScanning(false);
      },
    });
  };

  const filteredCandidates = candidates.filter((item) => {
    if (filterMode === "shuddha_only") return item.isStrictlyAuspicious;
    if (filterMode === "panchanga_shuddhi") return item.shuddhi.isAllGood && (item.combustion === "—" || !item.combustion);
    return true;
  });

  const selectedCandidate = filteredCandidates.find((c) => c.date === selectedDateStr) ?? filteredCandidates[0];

  const exportCsv = () => {
    if (!filteredCandidates.length) return;
    const headers = [
      "Date",
      "Weekday",
      "Panchanga Shuddhi",
      "Shuddha Lagnas Count",
      "Shuddha Lagnas Details",
      "Maasa",
      "Paksha-Tithi",
      "Nakshatra",
      "Yoga",
      "Karana",
      "Combustion",
      ...(balaPeople[0].nakshatra ? ["1st Tarabala", "1st Chandrabala"] : []),
      ...(enableSecondPerson && balaPeople[1]?.nakshatra ? ["2nd Tarabala", "2nd Chandrabala"] : []),
    ];
    const lines = [
      headers.join(","),
      ...filteredCandidates.map((c) => {
        const pakshaTithi = `${c.panchang.tithi.index <= 15 ? "Shukla" : "Krishna"} ${c.panchang.tithi.name}`;
        return [
          `"${c.date}"`,
          `"${c.weekdayName}"`,
          `"${c.shuddhi.isAllGood ? "SHUDDHI PASS" : "PROHIBITED ANGA"}"`,
          c.shuddhaLagnas.length,
          `"${c.shuddhaLagnas.map((l) => `${l.nameEn} (${l.spanLabel})`).join(" | ")}"`,
          `"${c.masa}"`,
          `"${pakshaTithi}"`,
          `"${c.panchang.nakshatra.name}"`,
          `"${c.panchang.yoga.name}"`,
          `"${c.panchang.karana.name}"`,
          `"${c.combustion}"`,
          ...(balaPeople[0].nakshatra ? [`"${c.balaValues?.[0]?.taraName ?? ""}"`, `"${c.balaValues?.[0]?.chandraNumber ?? ""}"`] : []),
          ...(enableSecondPerson && balaPeople[1]?.nakshatra ? [`"${c.balaValues?.[1]?.taraName ?? ""}"`, `"${c.balaValues?.[1]?.chandraNumber ?? ""}"`] : []),
        ].join(",");
      }),
    ];

    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `muhurtha-lagna-scan-${eventType}-${timeWindow}-${fromDate}-to-${toDate}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const content = (
    <>
      {/* Control Box */}
      <div style={{ display: "grid", gap: "16px", marginBottom: "20px" }}>
        <div className="section-block finder-controls-container" style={{ padding: "18px 22px" }}>
          <div className="finder-controls-row" style={{ display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "center", marginBottom: "16px" }}>
            <label className="finder-form-field finder-field-event" style={{ display: "flex", flexDirection: "column", gap: "6px", fontWeight: 600 }}>
              <span style={{ color: "var(--gold)" }}>Event Type:</span>
              <select
                value={eventType}
                disabled={isScanning}
                style={{
                  minHeight: "38px",
                  padding: "6px 12px",
                  borderRadius: "8px",
                  background: "var(--bg-2)",
                  color: "var(--text)",
                  border: "1px solid var(--border)",
                  font: "inherit",
                }}
                onChange={(e) => {
                  const nextType = e.target.value as EventType;
                  setEventType(nextType);
                  if (nextType === "marriage") {
                    setEnableSecondPerson(true);
                  }
                }}
              >
                {Object.values(EVENT_RULES).map((rule) => (
                  <option key={rule.id} value={rule.id}>
                    {rule.title}
                  </option>
                ))}
              </select>
            </label>

            {/* Time Window Dropdown */}
            <label className="finder-form-field finder-field-window" style={{ display: "flex", flexDirection: "column", gap: "6px", fontWeight: 600 }}>
              <span style={{ color: "var(--gold)" }}>Time Window:</span>
              <select
                value={timeWindow}
                disabled={isScanning}
                style={{
                  minHeight: "38px",
                  padding: "6px 12px",
                  borderRadius: "8px",
                  background: "var(--bg-2)",
                  color: "var(--text)",
                  border: "1px solid var(--border)",
                  font: "inherit",
                }}
                onChange={(e) => setTimeWindow(e.target.value as TimeWindowOption)}
              >
                <option value="morning">Sunrise – 13:00</option>
                <option value="daytime">Sunrise – Sunset</option>
                <option value="fullday">Full Day</option>
              </select>
            </label>

            <label className="finder-form-field finder-field-from" style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ color: "var(--muted)", fontSize: "12px" }}>From Date:</span>
              <input
                type="date"
                value={fromDate}
                disabled={isScanning}
                style={{ minHeight: "38px", padding: "6px 10px", borderRadius: "8px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", font: "inherit" }}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </label>

            <label className="finder-form-field finder-field-to" style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ color: "var(--muted)", fontSize: "12px" }}>To Date:</span>
              <input
                type="date"
                value={toDate}
                disabled={isScanning}
                style={{ minHeight: "38px", padding: "6px 10px", borderRadius: "8px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", font: "inherit" }}
                onChange={(e) => setToDate(e.target.value)}
              />
            </label>

            <label className="finder-form-field finder-field-city" style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "var(--muted)", fontSize: "12px" }}>
                <span>City / Location:</span>
                <button
                  type="button"
                  onClick={() => setShowMapModal(true)}
                  disabled={isScanning}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--gold)",
                    cursor: "pointer",
                    fontSize: "11px",
                    fontWeight: 700,
                  }}
                  title="Search place worldwide"
                >
                  🔍 Search Place
                </button>
              </span>
              <select
                value={cityKey}
                disabled={isScanning}
                style={{ minHeight: "38px", padding: "6px 10px", borderRadius: "8px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", font: "inherit" }}
                onChange={(e) => {
                  if (e.target.value === "__open_map__") {
                    setShowMapModal(true);
                  } else {
                    setCityKey(e.target.value);
                  }
                }}
              >
                <optgroup label="Default Cities">
                  {CITIES.map((c) => (
                    <option key={c.key} value={c.key}>{c.name}</option>
                  ))}
                </optgroup>
                {allCities.filter((c) => c.isCustom).length > 0 && (
                  <optgroup label="Custom Places">
                    {allCities.filter((c) => c.isCustom).map((c) => (
                      <option key={c.key} value={c.key}>📍 {c.name}</option>
                    ))}
                  </optgroup>
                )}
                <option value="__open_map__">🔍 + Search Place...</option>
              </select>
            </label>

            <div className="finder-actions-row" style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "16px", width: "100%" }}>
              <button
                type="button"
                className="panchanga-table-action"
                style={{
                  padding: "10px 22px",
                  background: "var(--gold)",
                  color: "#000",
                  fontWeight: 700,
                  borderRadius: "8px",
                  cursor: "pointer",
                }}
                disabled={isScanning}
                onClick={runScanner}
              >
                {isScanning ? "Scanning..." : "✨ Find"}
              </button>
              {isScanning && (
                <button type="button" className="panchanga-table-action" onClick={cancelScanner}>Cancel search</button>
              )}

              <button
                type="button"
                className="panchanga-table-action"
                style={{ padding: "10px 14px", borderRadius: "8px" }}
                onClick={() => setShowPersonBala((v) => !v)}
              >
                👥 {showPersonBala ? "Hide Bala Setup" : "Filter by Tarabala"}
              </button>
            </div>
          </div>

          {/* Bala Persons Selector */}
          {showPersonBala && (
            <div style={{ marginTop: "16px", padding: "14px", background: "rgba(255,255,255,0.03)", borderRadius: "8px", border: "1px dashed var(--border)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
                <h3 style={{ fontSize: "13px", margin: 0, color: "var(--gold)" }}>
                  Personal Tarabala &amp; Chandrabala Setup:
                </h3>

                <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "12px", color: "var(--gold)" }}>
                  <input
                    type="checkbox"
                    checked={enableSecondPerson}
                    disabled={isScanning}
                    onChange={(e) => setEnableSecondPerson(e.target.checked)}
                  />
                  <span>Include 2nd Person (for Marriage Muhurtha)</span>
                </label>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "18px" }}>
                {/* Person 1 (Always available) */}
                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                  <span style={{ fontSize: "12px", color: "var(--muted)", fontWeight: 600 }}>
                    {enableSecondPerson ? "1st Person (Bride / Karta):" : "Karta / 1st Person:"}
                  </span>
                  <select
                    value={balaPeople[0].nakshatra}
                    disabled={isScanning}
                    style={{ padding: "4px 8px", borderRadius: "6px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", fontSize: "12px" }}
                    onChange={(e) => {
                      const updated: [BalaPerson, BalaPerson] = [...balaPeople];
                      updated[0] = { ...updated[0], nakshatra: e.target.value };
                      onBalaPeopleChange(updated);
                    }}
                  >
                    <option value="">Select Nakshatra</option>
                    {NAKSHATRAS.map((nak) => (
                      <option key={nak} value={nak}>{nak}</option>
                    ))}
                  </select>

                  <select
                    value={balaPeople[0].pada ?? ""}
                    disabled={isScanning}
                    style={{ padding: "4px 8px", borderRadius: "6px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", fontSize: "12px" }}
                    onChange={(e) => {
                      const updated: [BalaPerson, BalaPerson] = [...balaPeople];
                      updated[0] = { ...updated[0], pada: e.target.value ? Number(e.target.value) : "" };
                      onBalaPeopleChange(updated);
                    }}
                  >
                    <option value="">Pada</option>
                    {PADAS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                {/* Person 2 (Shown only when enableSecondPerson is checked) */}
                {enableSecondPerson && (
                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <span style={{ fontSize: "12px", color: "var(--muted)", fontWeight: 600 }}>2nd Person (Groom):</span>
                    <select
                      value={balaPeople[1]?.nakshatra ?? ""}
                      disabled={isScanning}
                      style={{ padding: "4px 8px", borderRadius: "6px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", fontSize: "12px" }}
                      onChange={(e) => {
                        const updated: [BalaPerson, BalaPerson] = [...balaPeople];
                        updated[1] = { ...updated[1], nakshatra: e.target.value };
                        onBalaPeopleChange(updated);
                      }}
                    >
                      <option value="">Select Nakshatra</option>
                      {NAKSHATRAS.map((nak) => (
                        <option key={nak} value={nak}>{nak}</option>
                      ))}
                    </select>

                    <select
                      value={balaPeople[1]?.pada ?? ""}
                      disabled={isScanning}
                      style={{ padding: "4px 8px", borderRadius: "6px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", fontSize: "12px" }}
                      onChange={(e) => {
                        const updated: [BalaPerson, BalaPerson] = [...balaPeople];
                        updated[1] = { ...updated[1], pada: e.target.value ? Number(e.target.value) : "" };
                        onBalaPeopleChange(updated);
                      }}
                    >
                      <option value="">Pada</option>
                      {PADAS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {statusMessage && (
        <div role="status" style={{ padding: "12px 18px", borderRadius: "8px", background: "rgba(200, 148, 50, 0.1)", border: "1px solid var(--gold)", color: "var(--gold)", marginBottom: "16px", fontWeight: 600 }}>
          {statusMessage}
        </div>
      )}

      {/* Two-Column Master-Detail Results Section */}
      {candidates.length > 0 && (
        <div className="finder-two-column-layout">
          {/* LEFT COLUMN: Date Wise List */}
          <div className="section-block" style={{ padding: "16px 18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", flexWrap: "wrap", gap: "10px" }}>
              <h2 style={{ fontSize: "1.05rem", margin: 0, color: "var(--gold)" }}>
                Scanned Dates ({filteredCandidates.length})
              </h2>

              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <select
                  value={filterMode}
                  style={{ padding: "4px 8px", borderRadius: "6px", background: "var(--bg-2)", color: "var(--text)", border: "1px solid var(--border)", fontSize: "12px" }}
                  onChange={(e) => setFilterMode(e.target.value as any)}
                >
                  <option value="shuddha_only">🌟 Shuddha Lagnas Only</option>
                  <option value="panchanga_shuddhi">✨ Panchanga Shuddhi Only</option>
                  <option value="all">All Dates</option>
                </select>

                <button
                  type="button"
                  className="panchanga-table-action"
                  style={{ padding: "4px 8px", fontSize: "12px" }}
                  title="Export Scanned Results to CSV"
                  onClick={exportCsv}
                >
                  CSV
                </button>
              </div>
            </div>

            <p style={{ margin: "0 0 12px", fontSize: "11px", color: "var(--muted)" }}>
              Select a date below to inspect its Lagna details and Muhurtha doshas on the right:
            </p>

            <div style={{ maxHeight: "720px", overflowY: "auto", paddingRight: "4px" }}>
              {filteredCandidates.map((cand) => {
                const isSelected = selectedCandidate?.date === cand.date;
                return (
                  <button
                    key={cand.date}
                    type="button"
                    className={`finder-date-card ${isSelected ? "active" : ""}`}
                    onClick={() => setSelectedDateStr(cand.date)}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                      <span style={{ fontWeight: 700, fontSize: "14px", color: isSelected ? "var(--gold)" : "inherit" }}>
                        {dateLabel(cand.date)}
                      </span>
                      <span style={{ fontSize: "12px", color: cand.shuddhi.isVaraGood ? "var(--green)" : "var(--red)", fontWeight: 600 }}>
                        {cand.weekdayName}
                      </span>
                    </div>

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center", fontSize: "12px", marginBottom: "6px" }}>
                      <span style={{ color: cand.shuddhi.isTithiGood ? "var(--green)" : "var(--red)" }}>
                        {cand.panchang.tithi.index <= 15 ? "S" : "K"}-{cand.panchang.tithi.name}
                      </span>
                      <span style={{ color: "var(--muted)" }}>•</span>
                      <span style={{ color: cand.shuddhi.isNakshatraGood ? "var(--green)" : "var(--red)" }}>
                        {cand.panchang.nakshatra.name}
                      </span>
                    </div>

                    {/* Bala Indicators on Date Card */}
                    {cand.balaValues?.[0] && (
                      <div style={{ fontSize: "11px", margin: "4px 0", color: cand.balaValues[0].taraGood && cand.balaValues[0].chandraGood ? "var(--green)" : "var(--red)" }}>
                        👤 {balaPeople[0].nakshatra}: {cand.balaValues[0].taraName} ({cand.balaValues[0].taraGood ? "Tara ✓" : "Tara ✕"}) · Chandra {cand.balaValues[0].chandraNumber} ({cand.balaValues[0].chandraGood ? "✓" : "✕"})
                      </div>
                    )}
                    {enableSecondPerson && cand.balaValues?.[1] && (
                      <div style={{ fontSize: "11px", marginBottom: "4px", color: cand.balaValues[1].taraGood && cand.balaValues[1].chandraGood ? "var(--green)" : "var(--red)" }}>
                        👰 {balaPeople[1]?.nakshatra}: {cand.balaValues[1].taraName} ({cand.balaValues[1].taraGood ? "Tara ✓" : "Tara ✕"}) · Chandra {cand.balaValues[1].chandraNumber} ({cand.balaValues[1].chandraGood ? "✓" : "✕"})
                      </div>
                    )}

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px", marginTop: "4px" }}>
                      {cand.shuddhaLagnas.length > 0 ? (
                        <span style={{ color: "var(--green)", fontWeight: 700 }}>
                          🟢 {cand.shuddhaLagnas.length} Auspicious Lagnas Found
                        </span>
                      ) : (
                        <span style={{ color: "var(--red)" }}>
                          ✕ No Auspicious Lagnas
                        </span>
                      )}

                      {isSelected && (
                        <span style={{ color: "var(--gold)", fontWeight: 700 }}>Selected ➔</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT COLUMN: Lagna Inspector & Dosha Breakdown for the Selected Date */}
          <div className="section-block" style={{ padding: "18px 22px" }}>
            {selectedCandidate ? (
              <div>
                {/* Date Summary Card */}
                <div style={{ padding: "14px 16px", background: "rgba(255,255,255,0.025)", borderRadius: "10px", border: "1px solid var(--border)", marginBottom: "20px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "8px" }}>
                    <div>
                      <span className="eyebrow" style={{ fontSize: "11px" }}>Selected Date Details</span>
                      <h2 style={{ margin: "2px 0 0", fontSize: "1.3rem", color: "var(--gold)" }}>
                        {dateLabel(selectedCandidate.date)} ({selectedCandidate.weekdayName})
                      </h2>
                    </div>

                    <div>
                      {selectedCandidate.shuddhi.isAllGood ? (
                        <span style={{ padding: "4px 10px", borderRadius: "6px", background: "rgba(46,125,50,0.2)", border: "1px solid var(--green)", color: "var(--green)", fontWeight: 700, fontSize: "12px" }}>
                          ✓ Panchanga Shuddhi Pass (6/6)
                        </span>
                      ) : (
                        <span style={{ padding: "4px 10px", borderRadius: "6px", background: "rgba(255,95,86,0.15)", border: "1px solid var(--red)", color: "var(--red)", fontWeight: 600, fontSize: "12px" }}>
                          ⚠ Panchanga Ashuddha ({selectedCandidate.shuddhi.disallowedList.length} Prohibitions)
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: "14px 24px", fontSize: "12px", marginTop: "10px", color: "var(--text)" }}>
                    <div><strong>Maasa:</strong> <span style={{ color: selectedCandidate.shuddhi.isMasaGood ? "var(--green)" : "var(--red)" }}>{selectedCandidate.masa}</span></div>
                    <div><strong>Tithi:</strong> <span style={{ color: selectedCandidate.shuddhi.isTithiGood ? "var(--green)" : "var(--red)" }}>{selectedCandidate.panchang.tithi.index <= 15 ? "Shukla" : "Krishna"} {selectedCandidate.panchang.tithi.name}</span></div>
                    <div><strong>Nakshatra:</strong> <span style={{ color: selectedCandidate.shuddhi.isNakshatraGood ? "var(--green)" : "var(--red)" }}>{selectedCandidate.panchang.nakshatra.name}</span></div>
                    <div><strong>Yoga:</strong> <span style={{ color: selectedCandidate.shuddhi.isYogaGood ? "var(--green)" : "var(--red)" }}>{selectedCandidate.panchang.yoga.name}</span></div>
                    <div><strong>Karana:</strong> <span style={{ color: selectedCandidate.shuddhi.isKaranaGood ? "var(--green)" : "var(--red)" }}>{selectedCandidate.panchang.karana.name}</span></div>
                    <div><strong>Combustion:</strong> <span style={{ color: selectedCandidate.combustion === "—" ? "inherit" : "var(--red)" }}>{selectedCandidate.combustion}</span></div>
                    <div><strong>Sunrise:</strong> {formatClockShort(selectedCandidate.panchang.sunrise, city.timeZone)}</div>
                  </div>

                  {/* Prominent Tarabalam & Chandrabalam Panel */}
                  {(selectedCandidate.balaValues?.[0] || (enableSecondPerson && selectedCandidate.balaValues?.[1])) && (
                    <div style={{ marginTop: "12px", padding: "10px 14px", background: "rgba(200,148,50,0.06)", borderRadius: "8px", border: "1px dashed var(--gold)", fontSize: "12px" }}>
                      <strong style={{ color: "var(--gold)", display: "block", marginBottom: "6px" }}>
                        Personal Tarabala &amp; Chandrabala Profile:
                      </strong>
                      <div style={{ display: "grid", gap: "6px" }}>
                        {selectedCandidate.balaValues?.[0] && (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px" }}>
                            <span style={{ fontWeight: 600 }}>👤 {enableSecondPerson ? "1st Person" : "Karta"} ({balaPeople[0].nakshatra}-{balaPeople[0].pada}):</span>
                            <span style={{ color: selectedCandidate.balaValues[0].taraGood ? "var(--green)" : "var(--red)" }}>
                              Tarabala: <strong>{selectedCandidate.balaValues[0].taraName}</strong> ({selectedCandidate.balaValues[0].taraGood ? "Auspicious ✓" : "Inauspicious ✕"})
                            </span>
                            <span style={{ color: selectedCandidate.balaValues[0].chandraGood ? "var(--green)" : "var(--red)" }}>
                              Chandrabala: <strong>{selectedCandidate.balaValues[0].chandraNumber}th from Janma Rashi</strong> ({selectedCandidate.balaValues[0].chandraGood ? "Favorable ✓" : "Unfavorable ✕"})
                            </span>
                          </div>
                        )}
                        {enableSecondPerson && selectedCandidate.balaValues?.[1] && (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px" }}>
                            <span style={{ fontWeight: 600 }}>👰 2nd Person ({balaPeople[1]?.nakshatra}-{balaPeople[1]?.pada}):</span>
                            <span style={{ color: selectedCandidate.balaValues[1].taraGood ? "var(--green)" : "var(--red)" }}>
                              Tarabala: <strong>{selectedCandidate.balaValues[1].taraName}</strong> ({selectedCandidate.balaValues[1].taraGood ? "Auspicious ✓" : "Inauspicious ✕"})
                            </span>
                            <span style={{ color: selectedCandidate.balaValues[1].chandraGood ? "var(--green)" : "var(--red)" }}>
                              Chandrabala: <strong>{selectedCandidate.balaValues[1].chandraNumber}th from Janma Rashi</strong> ({selectedCandidate.balaValues[1].chandraGood ? "Favorable ✓" : "Unfavorable ✕"})
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedCandidate.shuddhi.disallowedList.length > 0 && (
                    <div style={{ marginTop: "10px", padding: "8px 12px", background: "rgba(255,95,86,0.08)", borderRadius: "6px", fontSize: "11px", color: "var(--red)", lineHeight: "1.4" }}>
                      <strong>Prohibited Angas:</strong> {selectedCandidate.shuddhi.disallowedList.join(", ")}
                    </div>
                  )}
                </div>

                {/* Lagna Breakdown Header */}
                <div style={{ marginBottom: "14px" }}>
                  <h3 style={{ margin: "0 0 4px", fontSize: "1.1rem", color: "var(--gold)" }}>
                    Lagnas in Selected Window (Comprehensive Analysis)
                  </h3>
                  <p style={{ margin: 0, fontSize: "12px", color: "var(--muted)" }}>
                    Detailed breakdown of each Lagna in the selected time window, including Saptamastha, Chandra, Kuja, Panchaka, and Rahu Kalam doshas:
                  </p>
                </div>

                {/* Lagna Cards List */}
                <div style={{ display: "grid", gap: "12px" }}>
                  {selectedCandidate.lagnasInWindow.map((lagna, i) => (
                    <div
                      key={i}
                      className={`finder-lagna-card ${lagna.isShuddha ? "shuddha" : "dosha"}`}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "8px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <span style={{ fontSize: "1.05rem", fontWeight: 700, color: lagna.isShuddha ? "var(--green)" : "var(--text)" }}>
                            {lagna.nameEn} Lagna
                          </span>
                          <span style={{ color: "var(--gold)", fontWeight: 600, fontSize: "12px" }}>
                            ⏱️ {lagna.spanLabel}
                          </span>
                        </div>

                        <div>
                          {lagna.isShuddha ? (
                            <span style={{ padding: "3px 8px", borderRadius: "6px", background: "rgba(46,125,50,0.25)", color: "var(--green)", border: "1px solid var(--green)", fontWeight: 700, fontSize: "11px" }}>
                              🟢 Auspicious Shuddha Lagna (0 Doshas)
                            </span>
                          ) : (
                            <span style={{ padding: "3px 8px", borderRadius: "6px", background: "rgba(255,95,86,0.15)", color: "var(--red)", border: "1px solid var(--red)", fontWeight: 600, fontSize: "11px" }}>
                              ⚠ Inauspicious Lagna ({lagna.activeDoshas.length} Doshas)
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Lagna Details: Shuddha vs Doshas */}
                      {lagna.isShuddha ? (
                        <div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 18px", fontSize: "11px", color: "var(--green)", marginBottom: "10px", lineHeight: "1.5" }}>
                            <span>✓ Saptama Shuddhi (7th house unoccupied)</span>
                            <span>✓ Chandra Shuddhi (Moon not in 6, 8, 12)</span>
                            <span>✓ No Ashtama Kuja Dosha</span>
                            <span>✓ No Bhrigu Shatka Dosha</span>
                            <span>✓ Panchaka Rahita (Auspicious Panchaka)</span>
                            <span>✓ No Rahu Kalam / Varjyam / Durmuhurtha</span>
                          </div>

                          <button
                            type="button"
                            className="panchanga-table-action"
                            style={{
                              padding: "7px 16px",
                              background: "var(--gold-soft)",
                              borderColor: "var(--gold)",
                              color: "var(--gold)",
                              fontWeight: 700,
                              borderRadius: "7px",
                              fontSize: "12px",
                              cursor: "pointer",
                            }}
                            onClick={() => onSelectDate(selectedCandidate.date, cityKey, lagna.timeStr24)}
                          >
                            👁️ View this Auspicious Lagna Chart on Dashboard ➔
                          </button>
                        </div>
                      ) : (
                        <div>
                          <div style={{ display: "grid", gap: "4px", fontSize: "11.5px", color: "var(--red)", marginBottom: "8px", lineHeight: "1.4" }}>
                            {lagna.activeDoshas.map((d, doshaIdx) => (
                              <div key={doshaIdx}>
                                <strong>⚠ {d.name}:</strong> {d.detail}
                              </div>
                            ))}
                          </div>

                          <button
                            type="button"
                            style={{
                              padding: "4px 10px",
                              background: "transparent",
                              border: "1px solid var(--border)",
                              color: "var(--muted)",
                              borderRadius: "6px",
                              fontSize: "11px",
                              cursor: "pointer",
                            }}
                            onClick={() => onSelectDate(selectedCandidate.date, cityKey, lagna.timeStr24)}
                          >
                            Inspect this Lagna Chart
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--muted)" }}>
                Please select a date from the left list.
              </div>
            )}
          </div>
        </div>
      )}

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
    <section className="panel muhurtha-shell">
      <div className="page-header muhurtha-page-header">
        <div className="muhurtha-title-actions">
          <div className="muhurtha-title" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <img src="./logo.png" alt="e-Muhurtha" style={{ height: "42px", width: "42px", borderRadius: "8px", objectFit: "contain" }} />
            <div>
              <span className="eyebrow">Interactive Master-Detail Scan</span>
              <h1>Muhurtha Analyzer</h1>
            </div>
          </div>
          {onBack && (
            <button className="panchanga-nav-button" type="button" onClick={onBack}>
              ← Back to Dashboard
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
          <strong style={{ color: "var(--text)" }}>Muhurtha Analyzer</strong>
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
