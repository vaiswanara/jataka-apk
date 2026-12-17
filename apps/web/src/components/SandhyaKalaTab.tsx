import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Download,
  HelpCircle,
  Info,
  MapPin,
  Moon,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react";
import { type City } from "../engine/cities";
import { todayIso } from "../lib/format";
import {
  calculateNityaKarmaDay,
  formatDuration,
  formatStandardTimestamp,
  formatVedicTimestamp,
  getTimezoneOffsetLabel,
  type NityaKarmaId,
  type SandhyaId,
  type TimeFormatMode,
} from "../lib/nityaKarma";
import { NITYA_KARMA_COPY, type NityaKarmaLang } from "../lib/nityaKarmaCopy";
import {
  buildExportFilename,
  buildSandhyaCsv,
  buildSandhyaIcs,
  triggerClientDownload,
  type ExportDurationDays,
  type ValarmMinutesBefore,
} from "../lib/sandhyaExport";
import "../styles/sankalpaPage.css";

interface SandhyaKalaTabProps {
  dateStr: string;
  city: City;
  allCities: City[];
  onSelectCityKey: (cityKey: string) => void;
}

const FORMAT_STORAGE_KEY = "ejataka-nitya-karma-time-format";

export default function SandhyaKalaTab({
  dateStr,
  city,
  allCities,
  onSelectCityKey,
}: SandhyaKalaTabProps) {
  const copy = NITYA_KARMA_COPY.en;

  const [timeFormat, setTimeFormat] = useState<TimeFormatMode>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem(FORMAT_STORAGE_KEY) as TimeFormatMode | null;
      if (saved === "standard" || saved === "vedic") return saved;
    }
    return "standard";
  });

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [openKalaInfo, setOpenKalaInfo] = useState<NityaKarmaId | null>(null);
  const [openSandhyaInfo, setOpenSandhyaInfo] = useState<SandhyaId | null>(null);
  const [solarInfoOpen, setSolarInfoOpen] = useState(false);
  const [refsExpanded, setRefsExpanded] = useState(false);
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const [cityQuery, setCityQuery] = useState("");
  const cityPickerRef = useRef<HTMLDivElement | null>(null);

  // Export Sandhya Timings state (UI stays English-only; exportLang controls exported titles)
  const [exportHelpOpen, setExportHelpOpen] = useState(false);
  const [exportStartDate, setExportStartDate] = useState<string>(dateStr);
  const [exportDateDirty, setExportDateDirty] = useState(false);
  const [exportDuration, setExportDuration] = useState<ExportDurationDays>(30);
  const [exportLang, setExportLang] = useState<NityaKarmaLang>("en");
  const [exportAlarmMins, setExportAlarmMins] = useState<ValarmMinutesBefore>(10);
  const [exportSandhyas, setExportSandhyas] = useState<Record<SandhyaId, boolean>>({
    pratah: true,
    madhyahnika: true,
    sayam: true,
  });
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!exportDateDirty) {
      setExportStartDate(dateStr);
    }
  }, [dateStr, exportDateDirty]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!cityMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (cityPickerRef.current && !cityPickerRef.current.contains(e.target as Node)) {
        setCityMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCityMenuOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKey);
    };
  }, [cityMenuOpen]);

  const filteredCities = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) return allCities;
    return allCities.filter((c) => c.name.toLowerCase().includes(q));
  }, [allCities, cityQuery]);

  const isViewingToday = dateStr === todayIso(city.timeZone);

  const handleTimeFormatChange = (next: TimeFormatMode) => {
    setTimeFormat(next);
    try {
      localStorage.setItem(FORMAT_STORAGE_KEY, next);
    } catch { }
  };

  const nityaKarmaData = useMemo(() => {
    try {
      return { result: calculateNityaKarmaDay(dateStr, city), error: null as string | null };
    } catch (err) {
      return {
        result: null,
        error: err instanceof Error ? err.message : copy.labels.errorHeading,
      };
    }
  }, [dateStr, city, copy.labels.errorHeading]);

  const renderTimestamp = (ms: number | null | undefined) => {
    if (!nityaKarmaData.result || ms === null || ms === undefined) {
      return <span aria-label={copy.unavailableText}>—</span>;
    }
    if (timeFormat === "standard") {
      const std = formatStandardTimestamp(ms, dateStr, city.timeZone);
      return (
        <>
          <span>{std.text}</span>
          {std.dayOffset === 1 && (
            <>
              {" "}
              <span className="skp-badge">{copy.nextDayBadge}</span>
            </>
          )}
          {std.dayOffset === -1 && (
            <>
              {" "}
              <span className="skp-badge">{copy.prevDayBadge}</span>
            </>
          )}
        </>
      );
    }

    const vedic = formatVedicTimestamp(
      ms,
      nityaKarmaData.result.solar.sunrise,
      nityaKarmaData.result.solar.prevSunrise,
    );
    return (
      <>
        <span>{vedic.text}</span>
        {vedic.reference === "prevSunrise" && (
          <sup className="skp-sr-star" title={copy.prevSrTitle} aria-label={copy.prevSrTitle}>
            *
          </sup>
        )}
      </>
    );
  };

  const solar = nityaKarmaData.result?.solar;
  const solarUnavailable = solar && (solar.sunrise === null || solar.sunset === null);

  const selectedSandhyaIds = useMemo(
    () =>
      (["pratah", "madhyahnika", "sayam"] as const).filter((id) => exportSandhyas[id]),
    [exportSandhyas],
  );

  const toggleExportSandhya = (id: SandhyaId) => {
    setExportSandhyas((prev) => ({ ...prev, [id]: !prev[id] }));
    setExportStatus(null);
  };

  const handleExport = (format: "csv" | "ics") => {
    if (!exportStartDate || selectedSandhyaIds.length === 0) return;
    try {
      const options = {
        startDateStr: exportStartDate,
        durationDays: exportDuration,
        selectedSandhyas: selectedSandhyaIds,
        city,
        lang: exportLang,
        alarmMinutesBefore: exportAlarmMins,
      };
      const filename = buildExportFilename(city.key, exportStartDate, exportDuration, format);
      if (format === "csv") {
        const { content, eventCount } = buildSandhyaCsv(options);
        triggerClientDownload(content, filename, "text/csv;charset=utf-8");
        setExportStatus(`Exported ${eventCount} CSV rows (${filename}).`);
      } else {
        const { content, eventCount } = buildSandhyaIcs(options);
        triggerClientDownload(content, filename, "text/calendar;charset=utf-8");
        setExportStatus(`Exported ${eventCount} ICS events (${filename}).`);
      }
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : "Export failed.");
    }
  };

  return (
    <div className="skp-page skp-tab-surface" lang="en">
      {/* Compact Format & Location Toolbar */}
      <div className="skp-tab-toolbar">
        <div className="skp-segmented" role="group" aria-label={copy.timeFormatLabel}>
          <button
            type="button"
            className="skp-seg-btn"
            aria-pressed={timeFormat === "standard"}
            onClick={() => handleTimeFormatChange("standard")}
          >
            {copy.standardFormat}
          </button>
          <button
            type="button"
            className="skp-seg-btn"
            aria-pressed={timeFormat === "vedic"}
            onClick={() => handleTimeFormatChange("vedic")}
          >
            {copy.vedicFormat}
          </button>
        </div>

        <div className="skp-loc-dropdown" ref={cityPickerRef}>
          <button
            type="button"
            className="skp-loc-trigger"
            aria-haspopup="listbox"
            aria-expanded={cityMenuOpen}
            aria-label={copy.labels.location}
            onClick={() => {
              setCityMenuOpen((prev) => !prev);
              setCityQuery("");
            }}
          >
            <MapPin size={13} aria-hidden="true" />
            <span>{city.name}</span>
            <ChevronDown size={13} aria-hidden="true" />
          </button>

          {cityMenuOpen && (
            <div className="skp-loc-menu" role="listbox" aria-label={copy.labels.location}>
              <input
                type="search"
                className="skp-loc-search"
                placeholder="Search city..."
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                autoFocus
              />
              <div className="skp-loc-options">
                {filteredCities.map((c) => {
                  const isSelected = c.key === city.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`skp-loc-option${isSelected ? " is-selected" : ""}`}
                      onClick={() => {
                        onSelectCityKey(c.key);
                        setCityMenuOpen(false);
                      }}
                    >
                      <span>{c.name}</span>
                      {isSelected && <Check size={14} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {nityaKarmaData.error && (
        <div className="skp-error" role="alert">
          <strong>{copy.labels.errorHeading}:</strong> {nityaKarmaData.error}
        </div>
      )}

      {/* Solar and Day Details */}
      <section className="skp-section" aria-labelledby="skp-sec-solar">
        <div className="skp-section-header">
          <h2 id="skp-sec-solar" className="skp-section-title">
            {copy.sections.solarDetails}
          </h2>
          {timeFormat === "vedic" && (
            <span className="skp-section-meta">{copy.labels.vedicLegend}</span>
          )}
        </div>

        {solarUnavailable ? (
          <p className="skp-note-inline">{copy.labels.solarUnavailable}</p>
        ) : (
          <>
            <div className="skp-solar-grid">
              <div className="skp-solar-item">
                <span className="skp-solar-label">
                  <Sunrise size={13} aria-hidden="true" />
                  {copy.labels.sunrise}
                </span>
                <span className="skp-solar-value">{renderTimestamp(solar?.sunrise)}</span>
              </div>

              <div className="skp-solar-item">
                <span className="skp-solar-label">
                  <Sun size={13} aria-hidden="true" />
                  {copy.labels.solarNoon}
                </span>
                <span className="skp-solar-value">{renderTimestamp(solar?.solarNoon)}</span>
                {solar?.isSolarNoonApproximate && (
                  <span className="skp-approx-row">
                    <span className="skp-approx-sub">({copy.approxBadge})</span>
                    <button
                      type="button"
                      className="skp-approx-info-btn"
                      aria-expanded={solarInfoOpen}
                      aria-label={`${copy.labels.solarNoon} — ${copy.labels.info}`}
                      onClick={() => setSolarInfoOpen((prev) => !prev)}
                    >
                      <Info size={13} aria-hidden="true" />
                    </button>
                  </span>
                )}
              </div>

              <div className="skp-solar-item">
                <span className="skp-solar-label">
                  <Sunset size={13} aria-hidden="true" />
                  {copy.labels.sunset}
                </span>
                <span className="skp-solar-value">{renderTimestamp(solar?.sunset)}</span>
              </div>

              <div className="skp-solar-item">
                <span className="skp-solar-label">
                  <Clock size={13} aria-hidden="true" />
                  {copy.labels.dinamana}
                </span>
                <span className="skp-solar-value">
                  {formatDuration(solar?.dinamanaMs, timeFormat)}
                </span>
              </div>

              <div className="skp-solar-item">
                <span className="skp-solar-label">
                  <Moon size={13} aria-hidden="true" />
                  {copy.labels.ratrimana}
                </span>
                <span className="skp-solar-value">
                  {formatDuration(solar?.ratrimanaMs, timeFormat)}
                </span>
              </div>
            </div>

            {solar?.isSolarNoonApproximate && solarInfoOpen && (
              <div className="skp-info-drawer">
                <p>{copy.approxSolarNoonNote}</p>
              </div>
            )}
          </>
        )}
      </section>

      {/* Trikala Sandhyavandana */}
      <section className="skp-section" aria-labelledby="skp-sec-sandhya">
        <div className="skp-section-header">
          <h2 id="skp-sec-sandhya" className="skp-section-title">
            {copy.sections.sandhyavandana}
          </h2>
          <span className="skp-section-meta">{copy.traditionalGhatiMethodLabel}</span>
        </div>

        <div className="skp-sandhya-list">
          {nityaKarmaData.result?.sandhyas.map((item) => {
            const sCopy = copy.sandhyas[item.id];
            const isExpanded = openSandhyaInfo === item.id;
            const isActive =
              isViewingToday &&
              item.start !== null &&
              item.end !== null &&
              nowMs >= item.start &&
              nowMs < item.end;
            return (
              <div
                key={item.id}
                className={`skp-sandhya-row skp-sandhya-row--${item.id}${isActive ? " skp-sandhya-row--active" : ""}`}
              >
                <div className="skp-sandhya-head">
                  <h3 className="skp-sandhya-name">
                    {item.id === "pratah" && <Sunrise size={15} aria-hidden="true" />}
                    {item.id === "madhyahnika" && <Sun size={15} aria-hidden="true" />}
                    {item.id === "sayam" && <Sunset size={15} aria-hidden="true" />}
                    <span>{sCopy.name}</span>
                    {isActive && <span className="skp-now-badge">{copy.nowBadge}</span>}
                  </h3>
                  <button
                    type="button"
                    className="skp-icon-btn"
                    aria-expanded={isExpanded}
                    aria-label={`${sCopy.name} — ${copy.labels.info}`}
                    onClick={() => setOpenSandhyaInfo(isExpanded ? null : item.id)}
                  >
                    <Info size={16} aria-hidden="true" />
                  </button>
                </div>

                <div className="skp-sandhya-cols">
                  <div className="skp-sandhya-col">
                    <span className="skp-sandhya-col-label">{copy.labels.from}</span>
                    <span className="skp-sandhya-time">{renderTimestamp(item.start)}</span>
                  </div>

                  <div className="skp-sandhya-col skp-sandhya-col--ref">
                    <span className="skp-sandhya-col-label skp-sandhya-col-label--ref">
                      {sCopy.referenceLabel}
                    </span>
                    <span className="skp-sandhya-time skp-sandhya-time--ref">
                      {renderTimestamp(item.solarReferenceTime)}
                    </span>
                    {item.id === "madhyahnika" && solar?.isSolarNoonApproximate && (
                      <span className="skp-approx-sub" title={copy.approxSolarNoonNote}>
                        ({copy.approxBadge})
                      </span>
                    )}
                  </div>

                  <div className="skp-sandhya-col skp-sandhya-col--end">
                    <span className="skp-sandhya-col-label">{copy.labels.to}</span>
                    <span className="skp-sandhya-time">{renderTimestamp(item.end)}</span>
                  </div>
                </div>

                {isExpanded && (
                  <div className="skp-info-drawer">
                    <p>{sCopy.note}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Nitya Karma Kala */}
      <section className="skp-section" aria-labelledby="skp-sec-kalas">
        <div className="skp-section-header">
          <h2 id="skp-sec-kalas" className="skp-section-title">
            {copy.sections.nityaKarmaKala}
          </h2>
        </div>

        <div className="skp-table-wrap">
          <table className="skp-table">
            <thead>
              <tr>
                <th scope="col">{copy.labels.kalaName}</th>
                <th scope="col">{copy.labels.from}</th>
                <th scope="col">{copy.labels.to}</th>
                <th scope="col" className="skp-table-info-col">
                  <span className="skp-sr-only">{copy.labels.info}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {nityaKarmaData.result?.kalas.map((kala) => {
                const kCopy = copy.kalas[kala.id];
                const isExpanded = openKalaInfo === kala.id;
                const isActive =
                  isViewingToday &&
                  kala.start !== null &&
                  kala.end !== null &&
                  nowMs >= kala.start &&
                  nowMs < kala.end;
                return (
                  <Fragment key={kala.id}>
                    <tr className={isActive ? "skp-kala-row--active" : undefined}>
                      <td className={`skp-kala-name skp-kala-name--${kala.category}`}>
                        <span className="skp-kala-dot" aria-hidden="true" />
                        <span>{kCopy.name}</span>
                        {isActive && <span className="skp-now-badge">{copy.nowBadge}</span>}
                      </td>
                      <td className="skp-table-time">{renderTimestamp(kala.start)}</td>
                      <td className="skp-table-time">{renderTimestamp(kala.end)}</td>
                      <td className="skp-table-info-col">
                        <button
                          type="button"
                          className="skp-icon-btn"
                          aria-expanded={isExpanded}
                          aria-label={`${kCopy.name} — ${copy.labels.info}`}
                          onClick={() => setOpenKalaInfo(isExpanded ? null : kala.id)}
                        >
                          <Info size={16} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr>
                        <td colSpan={4}>
                          <div className="skp-info-drawer">
                            <p>
                              <strong>{copy.labels.traditionalUsage}:</strong> {kCopy.usage}
                            </p>
                            <p>
                              <strong>{copy.labels.calculationMethod}:</strong> {kCopy.formulaDesc}
                            </p>
                            <p>
                              <strong>{copy.labels.scripturalSource}:</strong> {kCopy.source}
                            </p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        {timeFormat === "vedic" && (
          <p className="skp-note-inline">
            <sup className="skp-sr-star">*</sup> {copy.prevSrTitle}
          </p>
        )}
      </section>

      {/* Scriptural References and Information */}
      <section className="skp-section" aria-labelledby="skp-sec-refs">
        <div className="skp-section-header">
          <h2 id="skp-sec-refs" className="skp-section-title">
            {copy.sections.scripturalReferences}
          </h2>
        </div>

        <details
          className="skp-details"
          open={refsExpanded}
          onToggle={(e) => setRefsExpanded(e.currentTarget.open)}
        >
          <summary className="skp-details-summary">
            {refsExpanded ? copy.labels.hideReferences : copy.labels.showReferences}
          </summary>

          <div className="skp-ref-list">
            {copy.scripturalRefs.map((refItem) => (
              <article key={refItem.title} className="skp-ref-item">
                <h3 className="skp-ref-title">{refItem.title}</h3>
                <div className="skp-ref-source">{refItem.source}</div>
                {refItem.sanskrit && (
                  <blockquote className="skp-ref-sanskrit">{refItem.sanskrit}</blockquote>
                )}
                <p className="skp-ref-text">{refItem.meaning}</p>
                <p className="skp-ref-text">{refItem.interpretation}</p>
                <p className="skp-ref-text">{refItem.traditionNote}</p>
              </article>
            ))}
          </div>
        </details>

        <div className="skp-arghya-box">
          <h3>{copy.labels.arghyaInfoTitle}</h3>
          <p>{copy.labels.arghyaInfoBody}</p>
        </div>

        <p className="skp-disclaimer">
          <strong>{copy.labels.disclaimerTitle}:</strong> {copy.labels.disclaimerText}
        </p>
      </section>

      {/* Export Sandhya Timings (at end of page) */}
      <section className="skp-section skp-export-section" aria-labelledby="skp-sec-export">
        <div className="skp-export-box">
          <div className="skp-export-card-head">
            <div className="skp-export-title-group">
              <h2 id="skp-sec-export" className="skp-export-card-title">
                Export Sandhya Timings
              </h2>
              <span className="skp-export-loc-pill">
                <MapPin size={12} aria-hidden="true" />
                <span>
                  {city.name} · {getTimezoneOffsetLabel(city.timeZone, exportStartDate || dateStr)}
                </span>
              </span>
            </div>

            <button
              type="button"
              className="skp-export-help-btn"
              aria-expanded={exportHelpOpen}
              aria-controls="skp-export-help-drawer"
              onClick={() => setExportHelpOpen((prev) => !prev)}
            >
              <HelpCircle size={13} aria-hidden="true" />
              <span>{exportHelpOpen ? "Close Help" : "Import Help"}</span>
            </button>
          </div>

          {exportHelpOpen && (
            <div id="skp-export-help-drawer" className="skp-export-help-panel">
              <div className="skp-export-help-grid">
                <div className="skp-export-help-card">
                  <div className="skp-export-help-card-title">Android · Google Calendar</div>
                  <p className="skp-export-help-card-body">
                    Google Calendar mobile app cannot import <code>.ics</code> directly. Open{" "}
                    <strong>calendar.google.com</strong> in a browser →{" "}
                    <strong>Settings → Import &amp; export → Import</strong>. Events sync to your
                    phone automatically.
                  </p>
                </div>

                <div className="skp-export-help-card">
                  <div className="skp-export-help-card-title">iPhone / iPad · Apple</div>
                  <p className="skp-export-help-card-body">
                    Multi-event <code>.ics</code> import varies by iOS version. Open <code>.ics</code>{" "}
                    on Mac Apple Calendar (iCloud sync), or download <strong>.CSV</strong> and run{" "}
                    <a
                      href="https://www.icloud.com/shortcuts/15174ea991bf47e4addc5fec30afd951"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="skp-export-help-link"
                    >
                      Apple Shortcut (CSV to Reminders)
                    </a>
                    .
                  </p>
                </div>

                <div className="skp-export-help-card">
                  <div className="skp-export-help-card-title">Outlook · Web / Desktop</div>
                  <p className="skp-export-help-card-body">
                    Open <strong>Calendar → Add calendar → Upload from file</strong> and choose the
                    downloaded <code>.ics</code> file.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="skp-export-grid">
            <div className="skp-export-field">
              <label htmlFor="skp-export-start" className="skp-export-label">
                Start Date
              </label>
              <input
                id="skp-export-start"
                type="date"
                className="skp-export-input"
                value={exportStartDate}
                onChange={(e) => {
                  setExportStartDate(e.target.value);
                  setExportDateDirty(true);
                  setExportStatus(null);
                }}
              />
            </div>

            <div className="skp-export-field">
              <span className="skp-export-label">Duration</span>
              <div className="skp-segmented" role="group" aria-label="Export duration">
                {([30, 90, 365] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    className="skp-seg-btn"
                    aria-pressed={exportDuration === days}
                    onClick={() => {
                      setExportDuration(days);
                      setExportStatus(null);
                    }}
                  >
                    {days}d
                  </button>
                ))}
              </div>
            </div>

            <div className="skp-export-field">
              <span className="skp-export-label">Export Language</span>
              <div className="skp-segmented" role="group" aria-label="Export language">
                {(
                  [
                    { id: "en", label: "English" },
                    { id: "kn", label: "Kannada" },
                    { id: "te", label: "Telugu" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="skp-seg-btn"
                    aria-pressed={exportLang === opt.id}
                    onClick={() => {
                      setExportLang(opt.id);
                      setExportStatus(null);
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="skp-export-field">
              <label htmlFor="skp-export-alarm" className="skp-export-label">
                ICS Alert (VALARM)
              </label>
              <div className="skp-export-select-wrap">
                <select
                  id="skp-export-alarm"
                  className="skp-export-select"
                  value={exportAlarmMins}
                  onChange={(e) => {
                    setExportAlarmMins(Number(e.target.value) as ValarmMinutesBefore);
                    setExportStatus(null);
                  }}
                >
                  <option value={0}>At start time</option>
                  <option value={5}>5 min before</option>
                  <option value={10}>10 min before</option>
                  <option value={15}>15 min before</option>
                </select>
                <ChevronDown size={14} className="skp-export-select-icon" aria-hidden="true" />
              </div>
            </div>
          </div>

          <div className="skp-export-sandhyas-row">
            <div className="skp-export-sandhyas" role="group" aria-label="Select Sandhya periods">
              {(
                [
                  { id: "pratah", label: "Pratah Sandhya" },
                  { id: "madhyahnika", label: "Madhyahnika" },
                  { id: "sayam", label: "Sayam Sandhya" },
                ] as const
              ).map((item) => {
                const checked = exportSandhyas[item.id];
                return (
                  <label
                    key={item.id}
                    className={`skp-export-check${checked ? " is-checked" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleExportSandhya(item.id)}
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>

            <span className="skp-export-count-pill">
              {exportDuration * selectedSandhyaIds.length} events · {exportDuration}d
            </span>
          </div>

          <div className="skp-export-footer">
            <div className="skp-export-actions">
              <button
                type="button"
                className="skp-export-btn skp-export-btn--primary"
                disabled={!exportStartDate || selectedSandhyaIds.length === 0}
                onClick={() => handleExport("ics")}
              >
                <Calendar size={14} aria-hidden="true" />
                <span>Download .ICS (Calendar)</span>
              </button>
              <button
                type="button"
                className="skp-export-btn"
                disabled={!exportStartDate || selectedSandhyaIds.length === 0}
                onClick={() => handleExport("csv")}
              >
                <Download size={14} aria-hidden="true" />
                <span>Download .CSV (Shortcuts)</span>
              </button>
            </div>

            {selectedSandhyaIds.length === 0 && (
              <p className="skp-export-warn" role="status">
                Select at least one Sandhya period to export.
              </p>
            )}
            {exportStatus && selectedSandhyaIds.length > 0 && (
              <p className="skp-export-status" role="status">
                {exportStatus}
              </p>
            )}
            <p className="skp-export-note">
              ICS supports Apple Calendar, Google Calendar, and Outlook (direct multi-event ICS
              import varies by iOS version). CSV (Title, DateTime) supports Apple Shortcuts
              CSV-to-Reminders.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
