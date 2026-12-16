import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Info,
  MapPin,
  Moon,
  ScrollText,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react";
import { cityByKey, getAllCities } from "../engine/cities";
import { computeBirthPanchanga, type AyanamshaMode } from "../engine/panchangam";
import { nowLocal, todayIso } from "../lib/format";
import { calculatePanchangaDay } from "../lib/panchangaMath";
import { readAppSettings } from "../lib/settings";
import {
  calculateNityaKarmaDay,
  formatDuration,
  formatStandardTimestamp,
  formatVedicTimestamp,
  shiftIsoDate,
  type NityaKarmaId,
  type SandhyaId,
  type TimeFormatMode,
} from "../lib/nityaKarma";
import { NITYA_KARMA_COPY, type NityaKarmaLang } from "../lib/nityaKarmaCopy";
import SankalpaModal from "./SankalpaModal";
import "../styles/sankalpaPage.css";

interface SankalpaPageProps {
  theme: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSidebar?: () => void;
  onNavigatePage?: (page: any) => void;
  initialOpenSankalpa?: boolean;
}

const LANG_STORAGE_KEY = "ejataka-nitya-karma-lang";
const FORMAT_STORAGE_KEY = "ejataka-nitya-karma-time-format";

export default function SankalpaPage({ initialOpenSankalpa = false }: SankalpaPageProps) {
  const [settingsVersion, setSettingsVersion] = useState(0);

  useEffect(() => {
    const refresh = () => setSettingsVersion((v) => v + 1);
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const settings = useMemo(() => readAppSettings(), [settingsVersion]);
  const ayanamsha: AyanamshaMode = (settings.ayanamsha as AyanamshaMode) || 1;
  const allCities = useMemo(() => getAllCities(), [settingsVersion]);
  const [selectedCityKey, setSelectedCityKey] = useState<string>(() => settings.defaultCityKey);

  useEffect(() => {
    setSelectedCityKey(settings.defaultCityKey);
  }, [settings.defaultCityKey]);

  const city = useMemo(() => cityByKey(selectedCityKey), [selectedCityKey]);

  const initialLocal = useMemo(() => nowLocal(city.timeZone), [city.timeZone]);
  const [dateStr, setDateStr] = useState<string>(initialLocal.date);
  const [timeStr, setTimeStr] = useState<string>(initialLocal.time);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Update clock once per minute for active period highlighting (only used when viewing Today)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const isViewingToday = dateStr === todayIso(city.timeZone);

  // Keep date synced to configured location's local "Today" when location changes if user hasn't navigated away
  useEffect(() => {
    const cur = nowLocal(city.timeZone);
    setDateStr(cur.date);
    setTimeStr(cur.time);
  }, [city.key, city.timeZone]);

  const [lang, setLang] = useState<NityaKarmaLang>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem(LANG_STORAGE_KEY) as NityaKarmaLang | null;
      if (saved === "en" || saved === "kn" || saved === "te") return saved;
      const modalSaved = localStorage.getItem("ejataka-sankalpa-lang") as NityaKarmaLang | null;
      if (modalSaved === "en" || modalSaved === "kn" || modalSaved === "te") return modalSaved;
    }
    return "en";
  });

  const [timeFormat, setTimeFormat] = useState<TimeFormatMode>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem(FORMAT_STORAGE_KEY) as TimeFormatMode | null;
      if (saved === "standard" || saved === "vedic") return saved;
    }
    return "standard";
  });

  const [sankalpaModalOpen, setSankalpaModalOpen] = useState(Boolean(initialOpenSankalpa));

  useEffect(() => {
    const handleOpenSankalpa = () => setSankalpaModalOpen(true);
    window.addEventListener("ejataka-open-sankalpa", handleOpenSankalpa);
    return () => window.removeEventListener("ejataka-open-sankalpa", handleOpenSankalpa);
  }, []);
  const [openKalaInfo, setOpenKalaInfo] = useState<NityaKarmaId | null>(null);
  const [openSandhyaInfo, setOpenSandhyaInfo] = useState<SandhyaId | null>(null);
  const [refsExpanded, setRefsExpanded] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const [cityQuery, setCityQuery] = useState("");
  const cityPickerRef = useRef<HTMLDivElement | null>(null);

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

  const copy = NITYA_KARMA_COPY[lang];

  const handleLangChange = (next: NityaKarmaLang) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {}
  };

  const handleTimeFormatChange = (next: TimeFormatMode) => {
    setTimeFormat(next);
    try {
      localStorage.setItem(FORMAT_STORAGE_KEY, next);
    } catch {}
  };

  const handleToday = () => {
    const cur = nowLocal(city.timeZone);
    setDateStr(cur.date);
    setTimeStr(cur.time);
  };

  const handlePrevDay = () => setDateStr((d) => shiftIsoDate(d, -1));
  const handleNextDay = () => setDateStr((d) => shiftIsoDate(d, 1));

  // Astronomical & Nitya Karma calculations (independent of timeFormat)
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

  // Panchanga & Sankalpa calculation (reuses existing Daily Panchanga logic)
  const sankalpaCalc = useMemo(() => {
    try {
      const context = calculatePanchangaDay(dateStr, timeStr, city, ayanamsha);
      const instantPanchanga = computeBirthPanchanga(context.jd, ayanamsha);
      return { context, instantPanchanga, error: null as string | null };
    } catch (err) {
      return {
        context: null,
        instantPanchanga: null,
        error: err instanceof Error ? err.message : copy.labels.errorHeading,
      };
    }
  }, [dateStr, timeStr, city, ayanamsha, copy.labels.errorHeading]);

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

  const formattedDisplayDate = useMemo(() => {
    const [y, m, d] = dateStr.split("-");
    return y && m && d ? `${d}-${m}-${y}` : dateStr;
  }, [dateStr]);

  const activeLangLabel = lang === "kn" ? "ಕನ್ನಡ" : lang === "te" ? "తెలుగు" : "English";

  return (
    <main className="skp-page" lang={lang}>
      {/* Page Header */}
      <header className="skp-header">
        <div className="skp-header-top">
          <div className="skp-title-group">
            <h1 className="skp-title">{copy.pageTitle}</h1>
            <p className="skp-subtitle">{copy.pageSubtitle}</p>
          </div>

          <div className="skp-header-action">
            <button
              type="button"
              className="skp-btn skp-btn-primary skp-btn-pill"
              disabled={!sankalpaCalc.context}
              onClick={() => setSankalpaModalOpen(true)}
            >
              <ScrollText size={14} aria-hidden="true" />
              {copy.labels.viewSankalpa}
            </button>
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
                <MapPin size={12} aria-hidden="true" />
                <span>{city.name}</span>
                <ChevronDown size={12} aria-hidden="true" />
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
                            setSelectedCityKey(c.key);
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
        </div>
      </header>

      {/* 1. Date, Time Format & Language (Collapsible) */}
      <section className="skp-section skp-section--compact" aria-label={copy.sections.dateLocation}>
        <button
          type="button"
          id="skp-sec-date-loc"
          className="skp-collapse-btn"
          aria-expanded={controlsOpen}
          onClick={() => setControlsOpen((prev) => !prev)}
        >
          <span className="skp-collapse-date">{formattedDisplayDate}</span>
          <span className="skp-collapse-summary">
            {timeFormat === "standard" ? copy.standardFormat : copy.vedicFormat} · {activeLangLabel}
            {controlsOpen ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
          </span>
        </button>

        {controlsOpen && (
          <div className="skp-controls-panel">
            <div className="skp-date-bar">
              <button
                type="button"
                className="skp-btn skp-btn-square"
                onClick={handlePrevDay}
                aria-label={copy.labels.prevDay}
                title={copy.labels.prevDay}
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <input
                type="date"
                className="skp-date-input"
                value={dateStr}
                aria-label={copy.labels.date}
                onChange={(e) => {
                  if (e.target.value) setDateStr(e.target.value);
                }}
              />
              <button
                type="button"
                className="skp-btn skp-btn-square"
                onClick={handleNextDay}
                aria-label={copy.labels.nextDay}
                title={copy.labels.nextDay}
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`skp-btn${!isViewingToday ? " skp-btn-today-needed" : ""}`}
                onClick={handleToday}
              >
                {copy.labels.today}
              </button>
            </div>

            <div className="skp-top-controls">
              {/* Time Format Selector */}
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

              {/* Page Language Selector */}
              <div className="skp-segmented" role="group" aria-label={copy.languageLabel}>
                <button
                  type="button"
                  lang="en"
                  className="skp-seg-btn"
                  aria-pressed={lang === "en"}
                  onClick={() => handleLangChange("en")}
                >
                  English
                </button>
                <button
                  type="button"
                  lang="kn"
                  className="skp-seg-btn"
                  aria-pressed={lang === "kn"}
                  onClick={() => handleLangChange("kn")}
                >
                  ಕನ್ನಡ
                </button>
                <button
                  type="button"
                  lang="te"
                  className="skp-seg-btn"
                  aria-pressed={lang === "te"}
                  onClick={() => handleLangChange("te")}
                >
                  తెలుగు
                </button>
              </div>
            </div>
          </div>
        )}

        {(nityaKarmaData.error || sankalpaCalc.error) && (
          <div className="skp-error" role="alert">
            <strong>{copy.labels.errorHeading}:</strong>{" "}
            {nityaKarmaData.error || sankalpaCalc.error}
          </div>
        )}
      </section>

      {/* 3. Solar and Day Details */}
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
                  <span className="skp-approx-sub" title={copy.approxSolarNoonNote}>
                    ({copy.approxBadge})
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

            {solar?.isSolarNoonApproximate && (
              <p className="skp-note-inline">{copy.approxSolarNoonNote}</p>
            )}
          </>
        )}
      </section>

      {/* 4. Trikala Sandhyavandana */}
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

      {/* 5. Nitya Karma Kala */}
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

      {/* 6. Scriptural References and Information */}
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

      {/* Existing Sankalpa Modal (preserved) */}
      {sankalpaCalc.context && (
        <SankalpaModal
          isOpen={sankalpaModalOpen}
          onClose={() => setSankalpaModalOpen(false)}
          dateStr={dateStr}
          timeStr={timeStr}
          cityName={city.name}
          panchang={sankalpaCalc.context.panchang}
          vedicCalendar={sankalpaCalc.context.vedicCalendar}
          instantPanchanga={sankalpaCalc.instantPanchanga ?? undefined}
          weekday={sankalpaCalc.context.weekday}
        />
      )}
    </main>
  );
}
