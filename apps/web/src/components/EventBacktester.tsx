import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { printElementOrExportPdf } from "../lib/printHelper";
import { ArrowLeftRight, BookmarkPlus, BookOpen, CalendarPlus, Clock, Download, Eye, Pencil, Printer, Sparkles, Trash2, Upload } from "lucide-react";
import {
  deleteCustomCaseStudyPack,
  readCustomCaseStudyPacks,
  saveCustomCaseStudyPack,
  type CaseStudyPack,
} from "../lib/caseStudyPacks";
import {
  analyzeBacktestEvent,
  buildSampleBacktestEvents,
  EVENT_CATEGORIES,
  exportBacktestCsv,
  getCategoryMeta,
  sortEventsChronologically,
  type BacktestChartInput,
  type BacktestEvent,
  type BacktestEventAnalysis,
  type BacktestLocationInput,
  type EventCategory,
} from "../lib/eventBacktester";
import { formatDate } from "../lib/format";
import type { TransitCalculationResult } from "../lib/jataka";
import { displayBirthDate, type BirthProfile } from "../lib/profiles";

export interface EventBacktesterProps {
  profileId: string;
  birthDate: string;
  firstDate: string;
  lastDate: string;
  chart: BacktestChartInput;
  location: BacktestLocationInput;
  reference: "lagna" | "moon";
  onChangeReference: (reference: "lagna" | "moon") => void;
  planetName: (planet: string) => string;
  rashiName: (rashi: number) => string;
  onInspectInTimeline: (date: string, time: string) => void;
  onViewChart: (event: BacktestEvent, instant: number, transit: TransitCalculationResult) => void;
  activeCaseStudy?: CaseStudyPack;
  caseStudies?: CaseStudyPack[];
  savedProfiles?: BirthProfile[];
  fullProfile?: BirthProfile;
  onSelectCaseStudy?: (pack: CaseStudyPack) => void;
  onSwapPerson?: (nextProfileId: string, event: BacktestEvent) => void;
}

const STORAGE_PREFIX = "ejataka-dasha-backtest-events:";

function readStoredEvents(profileId: string): BacktestEvent[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${profileId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is BacktestEvent =>
        Boolean(item && typeof item.id === "string" && typeof item.date === "string" && typeof item.title === "string"),
    );
  } catch {
    return [];
  }
}

function writeStoredEvents(profileId: string, events: BacktestEvent[]) {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${profileId}`, JSON.stringify(events));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

function formatShortSpan(start: Date, end: Date, timeZone: string, fixedOffset?: number): string {
  const zone = fixedOffset === undefined ? timeZone : "UTC";
  const shift = fixedOffset === undefined ? 0 : Math.round(fixedOffset * 3_600_000);
  return `${formatDate(start.getTime() + shift, zone)} → ${formatDate(end.getTime() + shift, zone)}`;
}

function savTone(sav: number | null): "good" | "neutral" | "warn" {
  if (sav === null) return "neutral";
  if (sav >= 28) return "good";
  if (sav <= 24) return "warn";
  return "neutral";
}

function bavTone(bav: number | null): "good" | "neutral" | "warn" {
  if (bav === null) return "neutral";
  if (bav >= 4) return "good";
  if (bav <= 2) return "warn";
  return "neutral";
}

function guruBalaTone(status: string): "good" | "info" | "warn" {
  if (status === "Stable") return "good";
  if (status === "Partial") return "info";
  return "warn";
}

function shaniBalaTone(status: string): "good" | "info" | "warn" | "neutral" {
  if (status === "Favourable") return "good";
  if (status === "Sade Sati" || status === "Ashtama Shani" || status === "Ardhashtama Shani") return "warn";
  if (status === "Neutral") return "info";
  return "neutral";
}

export default function EventBacktester({
  profileId,
  birthDate,
  firstDate,
  lastDate,
  chart,
  location,
  reference,
  onChangeReference,
  planetName,
  rashiName,
  onInspectInTimeline,
  onViewChart,
  activeCaseStudy,
  caseStudies = [],
  savedProfiles = [],
  fullProfile,
  onSelectCaseStudy,
  onSwapPerson,
}: EventBacktesterProps) {
  const [events, setEvents] = useState<BacktestEvent[]>(() => {
    const stored = readStoredEvents(profileId);
    if (stored.length > 0) return stored;
    return activeCaseStudy?.events ?? [];
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<EventCategory>("marriage");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [note, setNote] = useState("");
  const [relatedProfileId, setRelatedProfileId] = useState("");
  const [otherParentProfileId, setOtherParentProfileId] = useState("");
  const [formError, setFormError] = useState("");
  const [viewMode, setViewMode] = useState<"both" | "timeline" | "table">("both");
  const [packFormOpen, setPackFormOpen] = useState(false);
  const [packTitle, setPackTitle] = useState("");
  const [packCategory, setPackCategory] = useState("Personal Research");
  const [packNotes, setPackNotes] = useState("");
  const [packTags, setPackTags] = useState("");
  const [packSavedMsg, setPackSavedMsg] = useState("");
  const importInputRef = useRef<HTMLInputElement>(null);
  const customPackIds = useMemo(() => new Set(readCustomCaseStudyPacks().map((p) => p.id)), [caseStudies]);

  useEffect(() => {
    const stored = readStoredEvents(profileId);
    setEvents(stored.length > 0 ? stored : (activeCaseStudy?.events ?? []));
    setEditingId(null);
    setRelatedProfileId("");
    setOtherParentProfileId("");
    setFormError("");
  }, [profileId, activeCaseStudy]);

  useEffect(() => {
    writeStoredEvents(profileId, events);
  }, [profileId, events]);

  const sortedEvents = useMemo(() => sortEventsChronologically(events), [events]);

  const analyses = useMemo<BacktestEventAnalysis[]>(() => {
    return sortedEvents.map((event) =>
      analyzeBacktestEvent({
        event,
        birthDate,
        chart,
        location,
        savedProfiles,
      }),
    );
  }, [sortedEvents, birthDate, chart, location, savedProfiles]);

  function resetForm() {
    setEditingId(null);
    setCategory("marriage");
    setTitle("");
    setDate("");
    setTime("12:00");
    setNote("");
    setRelatedProfileId("");
    setOtherParentProfileId("");
    setFormError("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!date) {
      setFormError("Select an event date.");
      return;
    }
    if (date < firstDate || date > lastDate) {
      setFormError(`Choose a date between ${displayBirthDate(firstDate)} and ${displayBirthDate(lastDate)}.`);
      return;
    }

    const catMeta = getCategoryMeta(category);
    const resolvedTitle = title.trim() || catMeta.defaultTitle;
    const resolvedTime = time.trim() || "12:00";
    const resolvedRelatedId =
      (category === "marriage" || category === "childbirth") && relatedProfileId
        ? relatedProfileId
        : undefined;
    const resolvedOtherParentId =
      category === "childbirth" && otherParentProfileId ? otherParentProfileId : undefined;

    if (editingId) {
      setEvents((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? {
                ...item,
                category,
                title: resolvedTitle,
                date,
                time: resolvedTime,
                note: note.trim() || undefined,
                relatedProfileId: resolvedRelatedId,
                otherParentProfileId: resolvedOtherParentId,
              }
            : item,
        ),
      );
      resetForm();
      return;
    }

    const newEvent: BacktestEvent = {
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      category,
      title: resolvedTitle,
      date,
      time: resolvedTime,
      note: note.trim() || undefined,
      relatedProfileId: resolvedRelatedId,
      otherParentProfileId: resolvedOtherParentId,
    };
    setEvents((prev) => [...prev, newEvent]);
    resetForm();
  }

  function startEdit(item: BacktestEvent) {
    setEditingId(item.id);
    setCategory(item.category);
    setTitle(item.title);
    setDate(item.date);
    setTime(item.time || "12:00");
    setNote(item.note ?? "");
    setRelatedProfileId(item.relatedProfileId ?? "");
    setOtherParentProfileId(item.otherParentProfileId ?? "");
    setFormError("");
  }

  function removeEvent(id: string) {
    setEvents((prev) => prev.filter((item) => item.id !== id));
    if (editingId === id) resetForm();
  }

  function loadSamples() {
    const samples = buildSampleBacktestEvents(birthDate).filter(
      (sample) => sample.date >= firstDate && sample.date <= lastDate,
    );
    if (samples.length === 0) {
      setFormError("Sample dates fall outside this chart's Vimshottari range.");
      return;
    }
    setEvents((prev) => {
      const existingIds = new Set(prev.map((e) => e.id));
      const merged = [...prev];
      for (const s of samples) {
        if (!existingIds.has(s.id)) merged.push(s);
      }
      return merged;
    });
    setFormError("");
  }

  function clearAll() {
    setEvents([]);
    resetForm();
  }

  function downloadBlob(content: string, filename: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleExportCsv() {
    const csv = exportBacktestCsv(analyses, planetName, rashiName);
    downloadBlob(csv, `event-backtest-${birthDate}.csv`, "text/csv;charset=utf-8");
  }

  function handleExportJson() {
    const payload = JSON.stringify({ version: 1, birthDate, events: sortedEvents }, null, 2);
    downloadBlob(payload, `event-backtest-${birthDate}.json`, "application/json");
  }

  function handleSaveAsPack(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!fullProfile) return;
    const slug = (packTitle.trim() || fullProfile.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const packId = `custom-pack-${slug || Date.now()}`;
    const packProfileId = `case-pack-${slug || Date.now()}`;
    const newPack: CaseStudyPack = {
      type: "case-study-pack",
      id: packId,
      title: packTitle.trim() || `${fullProfile.name} · Case Study`,
      category: packCategory.trim() || "Personal Research",
      description: `${sortedEvents.length} recorded life events for ${fullProfile.name} (${displayBirthDate(fullProfile.date)}).`,
      studyNotes: packNotes.trim() || "Custom research case study saved from Event Backtester.",
      tags: packTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      profile: {
        ...fullProfile,
        id: packProfileId,
        name: packTitle.trim() || `${fullProfile.name} (Case Study)`,
      },
      events: sortedEvents,
    };
    saveCustomCaseStudyPack(newPack);
    setPackFormOpen(false);
    setPackTitle("");
    setPackNotes("");
    setPackTags("");
    setPackSavedMsg(`Saved "${newPack.title}" to Research Case-Study Packs.`);
    onSelectCaseStudy?.(newPack);
  }

  function handleImportJson(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? ""));
        const list = Array.isArray(parsed) ? parsed : parsed?.events;
        if (!Array.isArray(list)) {
          setFormError("Invalid JSON format. Expected an array of events.");
          return;
        }
        const valid: BacktestEvent[] = list
          .filter(
            (item): item is BacktestEvent =>
              Boolean(item && typeof item.date === "string" && typeof item.title === "string"),
          )
          .map((item, idx) => ({
            id: typeof item.id === "string" && item.id ? item.id : `imp-${Date.now()}-${idx}`,
            title: item.title,
            category: EVENT_CATEGORIES.some((c) => c.value === item.category) ? item.category : "other",
            date: item.date,
            time: typeof item.time === "string" && item.time ? item.time : "12:00",
            note: typeof item.note === "string" ? item.note : undefined,
          }));
        if (valid.length === 0) {
          setFormError("No valid events found in the imported file.");
          return;
        }
        setEvents((prev) => {
          const existingIds = new Set(prev.map((e) => e.id));
          return [...prev, ...valid.filter((e) => !existingIds.has(e.id))];
        });
        setFormError("");
      } catch {
        setFormError("Could not parse the selected JSON file.");
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="dasha-lab-backtester">
      <section className="dasha-lab-panel" aria-labelledby="backtester-form-title">
        <div className="dasha-lab-section-heading">
          <div>
            <h2 id="backtester-form-title">Dasha + Gochara Event Backtester</h2>
            <p>
              Enter key life event dates (Marriage, Career, Illness, Recovery) to inspect Mahadasha / Antardasha /
              Pratyantardasha, Guru / Shani / Rahu transits, Guru Balam, Sade Sati, Ashtakavarga bindus, and Tarabalam on
              one timeline.
            </p>
          </div>
          <label>
            Transit houses from
            <select
              value={reference}
              onChange={(event) => onChangeReference(event.target.value === "lagna" ? "lagna" : "moon")}
            >
              <option value="moon">Janma Rashi (Moon) · {rashiName(chart.moonPosition.rasiIndex)}</option>
              <option value="lagna">Janma Lagna · {rashiName(chart.ascendant.rasiIndex)}</option>
            </select>
            <small className="backtester-field-hint">
              Gochara &amp; Bala use Janma Rashi; Natal Dasha houses use Janma Lagna.
            </small>
          </label>
        </div>

        <form className="backtester-form" onSubmit={handleSubmit}>
          <div className="backtester-form-grid">
            <label>
              Event category
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value as EventCategory)}
              >
                {EVENT_CATEGORIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Event title
              <input
                type="text"
                maxLength={80}
                placeholder={`e.g. ${getCategoryMeta(category).defaultTitle}`}
                value={title}
                onInput={(event) => setTitle(event.currentTarget.value)}
              />
            </label>
            <label>
              Event date
              <input
                type="date"
                required
                min={firstDate}
                max={lastDate}
                value={date}
                onInput={(event) => {
                  setDate(event.currentTarget.value);
                  setFormError("");
                }}
              />
            </label>
            <label>
              Local time
              <input
                type="time"
                step={1}
                value={time}
                onInput={(event) => setTime(event.currentTarget.value)}
              />
            </label>
          </div>

          {(category === "marriage" || category === "childbirth") && savedProfiles.length > 0 && (
            <div className="backtester-form-grid">
              {category === "childbirth" && (
                <label>
                  Other Parent Chart (Father / Mother, optional)
                  <select
                    value={otherParentProfileId}
                    onChange={(event) => setOtherParentProfileId(event.target.value)}
                  >
                    <option value="">None (Single parent study)</option>
                    {savedProfiles
                      .filter((p) => p.id !== profileId)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} · {displayBirthDate(p.date)}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              <label>
                {category === "marriage" ? "Spouse Chart (optional)" : "Son / Daughter Chart (optional)"}
                <select
                  value={relatedProfileId}
                  onChange={(event) => setRelatedProfileId(event.target.value)}
                >
                  <option value="">None</option>
                  {savedProfiles
                    .filter((p) => p.id !== profileId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {displayBirthDate(p.date)}
                      </option>
                    ))}
                </select>
              </label>
            </div>
          )}

          <label>
            Research note (optional)
            <input
              type="text"
              maxLength={240}
              placeholder="e.g. 7th lord Antardasha + Guru aspecting 7th house"
              value={note}
              onInput={(event) => setNote(event.currentTarget.value)}
            />
          </label>

          <div className="backtester-form-actions">
            <button type="submit" className="dasha-lab-primary backtester-btn-icon">
              <CalendarPlus size={17} aria-hidden="true" />
              {editingId ? "Update Event" : "Add Event"}
            </button>
            {editingId && (
              <button type="button" className="student-learning-detail-link" onClick={resetForm}>
                Cancel edit
              </button>
            )}
            <button type="button" className="student-learning-detail-link backtester-btn-icon" onClick={loadSamples}>
              <Sparkles size={16} aria-hidden="true" />
              Load sample events
            </button>
            {events.length > 0 && (
              <button type="button" className="student-learning-detail-link" onClick={clearAll}>
                Clear all ({events.length})
              </button>
            )}
            <button
              type="button"
              className="student-learning-detail-link backtester-btn-icon"
              onClick={() => importInputRef.current?.click()}
            >
              <Upload size={15} aria-hidden="true" />
              Import JSON
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              aria-label="Import events JSON"
              onChange={handleImportJson}
            />
          </div>
          {formError && <p role="alert">{formError}</p>}
        </form>

        {!chart.ashtakavarga && (
          <p className="dasha-lab-muted backtester-notice">
            Ashtakavarga bindus require all 7 planets (Sun–Saturn) placed in the chart. Place them in Manual Input or
            select a Saved Profile to see BAV &amp; SAV scores.
          </p>
        )}
      </section>

      {caseStudies.length > 0 && onSelectCaseStudy && (
        <section className="dasha-lab-panel backtester-case-studies" aria-labelledby="backtester-packs-title">
          <div className="dasha-lab-section-heading">
            <div>
              <h2 id="backtester-packs-title">Research Case-Study Packs</h2>
              <p>Open anonymized sample charts with pre-loaded life events and study notes from epata-data.</p>
            </div>
          </div>
          <div className="backtester-pack-grid">
            {caseStudies.map((pack) => {
              const isActive = activeCaseStudy?.id === pack.id;
              return (
                <article key={pack.id} className="backtester-pack-card" data-active={isActive || undefined}>
                  <div className="backtester-pack-top">
                    <span className="backtester-category-badge">{pack.category}</span>
                    <span className="dasha-lab-muted">{pack.events.length} events</span>
                  </div>
                  <h3>{pack.title}</h3>
                  <p>{pack.description}</p>
                  {pack.tags && pack.tags.length > 0 && (
                    <div className="backtester-pattern-chips">
                      {pack.tags.map((tag) => (
                        <span key={tag} className="backtester-status-pill" data-tone="neutral">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="backtester-pack-actions backtester-pattern-chips">
                    <button
                      type="button"
                      className={isActive ? "student-learning-detail-link backtester-btn-icon" : "dasha-lab-primary backtester-btn-icon"}
                      onClick={() => {
                        if (isActive) {
                          setEvents(pack.events);
                        } else {
                          onSelectCaseStudy(pack);
                        }
                      }}
                    >
                      <BookOpen size={15} aria-hidden="true" />
                      {isActive ? "Reset Pack Events" : "Open Case Study"}
                    </button>
                    <button
                      type="button"
                      className="student-learning-detail-link backtester-btn-icon"
                      title="Download JSON for epata-data"
                      onClick={() =>
                        downloadBlob(
                          JSON.stringify(pack, null, 2),
                          `${pack.id}.json`,
                          "application/json",
                        )
                      }
                    >
                      <Download size={14} aria-hidden="true" />
                      JSON
                    </button>
                    {customPackIds.has(pack.id) && (
                      <button
                        type="button"
                        className="student-learning-detail-link"
                        aria-label={`Delete ${pack.title}`}
                        onClick={() => deleteCustomCaseStudyPack(pack.id)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          {activeCaseStudy && (
            <div className="backtester-study-guide" role="note">
              <strong>Study Guide · {activeCaseStudy.title}</strong>
              <p>{activeCaseStudy.studyNotes}</p>
            </div>
          )}
        </section>
      )}

      {analyses.length === 0 ? (
        <section className="dasha-lab-panel backtester-empty">
          <p>
            No life events added yet for this chart. Add an event date above or click{" "}
            <strong>Load sample events</strong> to test the Dasha + Gochara + Ashtakavarga + Tarabalam timeline.
          </p>
        </section>
      ) : (
        <>
          {packSavedMsg && (
            <p className="dasha-lab-muted" role="status">
              {packSavedMsg}
            </p>
          )}

          {packFormOpen && fullProfile && (
            <form className="dasha-lab-panel backtester-form" onSubmit={handleSaveAsPack}>
              <div className="dasha-lab-section-heading">
                <h3>Save Current Chart &amp; Events as Research Case-Study Pack</h3>
                <p>Adds this pack to the Birth chart dropdown (Research Case-Study Packs).</p>
              </div>
              <div className="backtester-form-grid">
                <label>
                  Pack title
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={packTitle}
                    onInput={(e) => setPackTitle(e.currentTarget.value)}
                  />
                </label>
                <label>
                  Category
                  <input
                    type="text"
                    maxLength={40}
                    value={packCategory}
                    onInput={(e) => setPackCategory(e.currentTarget.value)}
                  />
                </label>
                <label>
                  Tags (comma-separated)
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="e.g. Career, Marriage, Dasha"
                    value={packTags}
                    onInput={(e) => setPackTags(e.currentTarget.value)}
                  />
                </label>
              </div>
              <label>
                Study notes / Sutra explanation
                <textarea
                  rows={2}
                  maxLength={500}
                  placeholder="Key astrological observations for this case study..."
                  value={packNotes}
                  onInput={(e) => setPackNotes(e.currentTarget.value)}
                />
              </label>
              <div className="backtester-form-actions">
                <button type="submit" className="dasha-lab-primary backtester-btn-icon">
                  <BookmarkPlus size={15} aria-hidden="true" />
                  Save Pack
                </button>
                <button
                  type="button"
                  className="student-learning-detail-link"
                  onClick={() => setPackFormOpen(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="backtester-view-bar">
            <div className="backtester-export-group">
              <span className="dasha-lab-muted">
                Showing <strong>{analyses.length}</strong> chronological {analyses.length === 1 ? "event" : "events"}
              </span>
              <div className="backtester-export-buttons">
                <button
                  type="button"
                  className="student-learning-detail-link backtester-btn-icon"
                  onClick={handleExportCsv}
                >
                  <Download size={14} aria-hidden="true" />
                  CSV
                </button>
                <button
                  type="button"
                  className="student-learning-detail-link backtester-btn-icon"
                  onClick={handleExportJson}
                >
                  <Download size={14} aria-hidden="true" />
                  JSON
                </button>
                <button
                  type="button"
                  className="student-learning-detail-link backtester-btn-icon"
                  onClick={() => void printElementOrExportPdf(null, "Event_Backtester_Report.pdf", "Event Backtester Report")}
                >
                  <Printer size={14} aria-hidden="true" />
                  Print
                </button>
                {fullProfile && (
                  <button
                    type="button"
                    className="student-learning-detail-link backtester-btn-icon"
                    onClick={() => {
                      setPackTitle(activeCaseStudy?.title ?? `${fullProfile.name} · Case Study`);
                      setPackCategory(activeCaseStudy?.category ?? "Personal Research");
                      setPackNotes(activeCaseStudy?.studyNotes ?? "");
                      setPackTags(activeCaseStudy?.tags?.join(", ") ?? "");
                      setPackSavedMsg("");
                      setPackFormOpen((open) => !open);
                    }}
                  >
                    <BookmarkPlus size={14} aria-hidden="true" />
                    Save as Case-Study Pack
                  </button>
                )}
              </div>
            </div>
            <div className="student-learning-modes backtester-view-modes" role="group" aria-label="Backtester display mode">
              {(
                [
                  ["both", "Timeline + Table"],
                  ["timeline", "Timeline"],
                  ["table", "Comparison Table"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={viewMode === mode}
                  onClick={() => setViewMode(mode)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {(viewMode === "both" || viewMode === "timeline") && (
            <section className="dasha-lab-panel" aria-labelledby="backtester-timeline-heading">
              <div className="dasha-lab-section-heading">
                <h2 id="backtester-timeline-heading">Chronological Event Timeline</h2>
                <p>
                  Sorted oldest to newest · Transit houses from{" "}
                  {reference === "lagna" ? "Janma Lagna" : "Janma Rashi (Moon)"}
                </p>
              </div>
              <ol className="backtester-timeline">
                {analyses.map((analysis, index) => {
                  const {
                    event: evt,
                    dasha,
                    gochara,
                    bala,
                    tarabala,
                    patterns,
                    dashaLordsGochara,
                    natalOverlays,
                    confluence,
                    relatedPerson,
                    otherParent,
                    transit,
                    instant,
                    ageText,
                    error,
                  } = analysis;
                  const catMeta = getCategoryMeta(evt.category);
                  return (
                    <li key={evt.id} className="backtester-timeline-item" data-category={evt.category}>
                      <div className="backtester-timeline-marker" aria-hidden="true">
                        <span>{index + 1}</span>
                      </div>
                      <article className="backtester-card" data-category={evt.category}>
                        <header className="backtester-card-header">
                          <div className="backtester-card-title-group">
                            <span className="backtester-category-badge" data-category={evt.category}>
                              {catMeta.label}
                            </span>
                            <h3>{evt.title}</h3>
                            <p className="dasha-lab-muted">
                              {displayBirthDate(evt.date)} · {evt.time || "12:00"}
                              {ageText ? ` · Age ${ageText}` : ""}
                            </p>
                          </div>
                          <div className="backtester-card-actions">
                            {instant && transit && (
                              <>
                                <button
                                  type="button"
                                  className="student-learning-detail-link backtester-btn-icon"
                                  onClick={() => onInspectInTimeline(evt.date, evt.time || "12:00")}
                                >
                                  <Clock size={15} aria-hidden="true" />
                                  Study Timeline
                                </button>
                                <button
                                  type="button"
                                  className="student-learning-detail-link backtester-btn-icon"
                                  onClick={() => onViewChart(evt, instant.getTime(), transit)}
                                >
                                  <Eye size={15} aria-hidden="true" />
                                  T1 Chart
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              className="student-learning-detail-link"
                              aria-label={`Edit ${evt.title}`}
                              onClick={() => startEdit(evt)}
                            >
                              <Pencil size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="student-learning-detail-link"
                              aria-label={`Remove ${evt.title}`}
                              onClick={() => removeEvent(evt.id)}
                            >
                              <Trash2 size={15} aria-hidden="true" />
                            </button>
                          </div>
                        </header>

                        {error ? (
                          <p role="alert">{error}</p>
                        ) : (
                          <div className="backtester-card-body">
                            {confluence && (
                              <div className="backtester-confluence-bar">
                                <div className="backtester-confluence-head">
                                  <span className="backtester-pill-label">Event Confluence</span>
                                  <span
                                    className="backtester-status-pill"
                                    data-tone={
                                      confluence.percent >= 67
                                        ? "good"
                                        : confluence.percent >= 45
                                          ? "info"
                                          : "warn"
                                    }
                                  >
                                    {confluence.label} · {confluence.supportive}/{confluence.total} Supportive
                                  </span>
                                </div>
                                <div
                                  className="backtester-meter-track"
                                  role="progressbar"
                                  aria-valuenow={confluence.percent}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-label={`Confluence score ${confluence.percent}%`}
                                >
                                  <div
                                    className="backtester-meter-fill"
                                    style={{ width: `${confluence.percent}%` }}
                                    data-tone={
                                      confluence.percent >= 67
                                        ? "good"
                                        : confluence.percent >= 45
                                          ? "info"
                                          : "warn"
                                    }
                                  />
                                </div>
                              </div>
                            )}

                            {patterns &&
                              (patterns.dashaLinks.length > 0 ||
                                patterns.doubleTransitHouses.length > 0 ||
                                patterns.sandhiAlerts.length > 0) && (
                                <div className="backtester-patterns-strip" aria-label="Detected astrological patterns">
                                  <span className="backtester-pill-label">
                                    Detected Patterns (Target H{patterns.targetHouses.join(", H")})
                                  </span>
                                  <div className="backtester-pattern-chips">
                                    {patterns.dashaLinks.map((link) => (
                                      <span key={link} className="backtester-status-pill" data-tone="good">
                                        {link}
                                      </span>
                                    ))}
                                    {patterns.doubleTransitHouses.length > 0 && (
                                      <span className="backtester-status-pill" data-tone="info">
                                        Double Transit on H{patterns.doubleTransitHouses.join(", H")}
                                      </span>
                                    )}
                                    {patterns.sandhiAlerts.map((alert) => (
                                      <span key={alert} className="backtester-status-pill" data-tone="warn">
                                        {alert}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}
                            {dasha && (
                              <div className="backtester-dasha-strip">
                                {(
                                  [
                                    ["Mahadasha", dasha.mahadasha],
                                    ["Antardasha", dasha.antardasha],
                                    ["Pratyantardasha", dasha.pratyantardasha],
                                  ] as const
                                ).map(([label, level]) => {
                                  return (
                                    <div key={label} className="backtester-dasha-pill">
                                      <span className="backtester-pill-label">{label}</span>
                                      <strong>{level ? planetName(level.lord) : "—"}</strong>
                                      {level && (
                                        <small>
                                          {level.natalHouseFromLagna ? `Natal H${level.natalHouseFromLagna} (Lagna)` : ""}
                                          {level.natalRashi !== undefined ? ` · ${rashiName(level.natalRashi)}` : ""}
                                        </small>
                                      )}
                                      {level && (
                                        <small className="backtester-span">
                                          {formatShortSpan(
                                            level.startDate,
                                            level.endDate,
                                            location.timeZone,
                                            location.fixedOffset,
                                          )}
                                        </small>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {gochara && (
                              <div className="backtester-gochara-grid">
                                {gochara.map((g) => {
                                  const primaryHouse = reference === "lagna" ? g.houseFromLagna : g.houseFromMoon;
                                  const secondaryLabel =
                                    reference === "lagna" ? `M-H${g.houseFromMoon}` : `L-H${g.houseFromLagna}`;
                                  return (
                                    <div key={g.planet} className="backtester-gochara-card">
                                      <div className="backtester-gochara-top">
                                        <strong>
                                          {planetName(g.planet)}
                                          {g.isRetrograde ? " (R)" : ""}
                                        </strong>
                                        <span
                                          className="backtester-status-pill"
                                          data-tone={g.isShubhaFromMoon ? (g.vedha.hasVedha ? "warn" : "good") : "neutral"}
                                        >
                                          {g.isShubhaFromMoon
                                            ? g.vedha.hasVedha
                                              ? `Vedha (${g.vedha.obstructingPlanets.map(planetName).join(", ")})`
                                              : "Shubha"
                                            : "Ashubha"}
                                        </span>
                                      </div>
                                      <div className="backtester-gochara-pos">
                                        <span>{rashiName(g.rasiIndex)}</span>
                                        <span>
                                          <strong>H{primaryHouse}</strong> ({secondaryLabel})
                                        </span>
                                      </div>
                                      <div className="backtester-bindus">
                                        {g.bavBindus !== null && (
                                          <span className="backtester-bindu-chip" data-tone={bavTone(g.bavBindus)}>
                                            BAV {g.bavBindus}/8
                                          </span>
                                        )}
                                        {g.savBindus !== null && (
                                          <span className="backtester-bindu-chip" data-tone={savTone(g.savBindus)}>
                                            SAV {g.savBindus}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {bala && (
                              <div className="backtester-bala-strip" aria-label="Guru and Shani Bala summary">
                                <div className="backtester-bala-item">
                                  <span className="backtester-pill-label">Guru Balam (from Moon)</span>
                                  <span
                                    className="backtester-status-pill"
                                    data-tone={guruBalaTone(bala.guruBala)}
                                  >
                                    {bala.guruBala} · H{bala.guruHouseFromMoon}
                                  </span>
                                </div>
                                <div className="backtester-bala-item">
                                  <span className="backtester-pill-label">Shani Transit (from Moon)</span>
                                  <span
                                    className="backtester-status-pill"
                                    data-tone={shaniBalaTone(bala.shaniBala)}
                                  >
                                    {bala.shaniBala} · H{bala.shaniHouseFromMoon}
                                  </span>
                                </div>
                                {tarabala?.result && (
                                  <div className="backtester-bala-item">
                                    <span className="backtester-pill-label">Tarabalam</span>
                                    <span
                                      className="backtester-status-pill"
                                      data-tone={tarabala.result.isGood ? "good" : "warn"}
                                    >
                                      {tarabala.result.name} · {tarabala.result.isGood ? "Shubha" : "Ashubha"}
                                    </span>
                                  </div>
                                )}
                                {tarabala && (
                                  <div className="backtester-bala-item">
                                    <span className="backtester-pill-label">Chandrabala</span>
                                    <span
                                      className="backtester-status-pill"
                                      data-tone={tarabala.moonHouseFromNatalMoon === 8 ? "warn" : "info"}
                                    >
                                      {tarabala.moonHouseFromNatalMoon === 8
                                        ? "Ashtama Chandra (H8)"
                                        : `Moon H${tarabala.moonHouseFromNatalMoon}`}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}

                            {tarabala && (
                              <div className="backtester-tarabala-strip">
                                <div>
                                  <span className="backtester-pill-label">Nakshatra Transit</span>
                                  <strong>
                                    {tarabala.natalNakshatraName} → {tarabala.transitMoonNakshatraName}
                                  </strong>
                                  <small>
                                    Transit Moon in {rashiName(tarabala.transitMoonRasiIndex)} (H
                                    {tarabala.moonHouseFromNatalMoon} from Janma Rashi)
                                  </small>
                                </div>
                              </div>
                            )}

                            {dashaLordsGochara && dashaLordsGochara.length > 0 && (
                              <div className="backtester-dasha-gochara-strip">
                                <span className="backtester-pill-label">
                                  Active Dasha Lords in Transit &amp; D9 Dignity
                                </span>
                                <div className="backtester-dasha-gochara-grid">
                                  {dashaLordsGochara.map((dl) => {
                                    const h = reference === "lagna" ? dl.houseFromLagna : dl.houseFromMoon;
                                    const flags = [
                                      dl.isRetrograde ? "R" : "",
                                      dl.isCombust ? "C" : "",
                                    ]
                                      .filter(Boolean)
                                      .join("/");
                                    return (
                                      <div key={`${dl.role}-${dl.lord}`} className="backtester-dl-chip">
                                        <strong>
                                          {dl.role}: {planetName(dl.lord)}
                                          {flags ? ` (${flags})` : ""}
                                        </strong>
                                        <span>
                                          {rashiName(dl.transitRasiIndex)} · H{h}
                                          {dl.bavBindus !== null ? ` · BAV ${dl.bavBindus}/8` : ""}
                                          {dl.savBindus !== null ? ` · SAV ${dl.savBindus}` : ""}
                                        </span>
                                        {dl.natalD9RasiIndex !== undefined && (
                                          <small>
                                            D9: {rashiName(dl.natalD9RasiIndex)}
                                            {dl.isVargottama ? " · Vargottama" : ""}
                                            {dl.natalDignity ? ` · ${dl.natalDignity}` : ""}
                                          </small>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {natalOverlays && natalOverlays.length > 0 && (
                              <div className="backtester-overlays-strip">
                                <span className="backtester-pill-label">Transit Over Natal Points</span>
                                <div className="backtester-pattern-chips">
                                  {natalOverlays.map((ov) => (
                                    <span
                                      key={ov.transitPlanet}
                                      className="backtester-status-pill"
                                      data-tone="info"
                                    >
                                      {planetName(ov.transitPlanet)} in {rashiName(ov.transitRasiIndex)} over Natal{" "}
                                      {ov.natalTargets.map((t) => (t === "Lagna" ? "Lagna" : planetName(t))).join(", ")}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {[
                              { person: otherParent, swapId: evt.otherParentProfileId, label: "Other Parent" },
                              { person: relatedPerson, swapId: evt.relatedProfileId, label: relatedPerson?.role ?? "2nd Person" },
                            ].map(
                              ({ person, swapId, label }) =>
                                person && (
                                  <div key={label} className="backtester-related-panel" aria-label={`${label} cross-chart study`}>
                                    <div className="backtester-related-head">
                                      <span className="backtester-pill-label">
                                        {person.role}: {person.profileName}
                                      </span>
                                      <div className="backtester-pattern-chips">
                                        {person.confluence && (
                                          <span
                                            className="backtester-status-pill"
                                            data-tone={
                                              person.confluence.percent >= 67
                                                ? "good"
                                                : person.confluence.percent >= 45
                                                  ? "info"
                                                  : "warn"
                                            }
                                          >
                                            {person.role}: {person.confluence.label} (
                                            {person.confluence.supportive}/{person.confluence.total})
                                          </span>
                                        )}
                                        {swapId && onSwapPerson && person.role !== "Child" && (
                                          <button
                                            type="button"
                                            className="student-learning-detail-link backtester-btn-icon"
                                            onClick={() => onSwapPerson(swapId, evt)}
                                          >
                                            <ArrowLeftRight size={14} aria-hidden="true" />
                                            Swap 1st ↔ {person.role}
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                    {person.error ? (
                                      <p role="alert">{person.error}</p>
                                    ) : (
                                      <>
                                        <div className="backtester-related-meta">
                                          <span>
                                            Lagna: <strong>{rashiName(person.lagnaRasiIndex)}</strong>
                                          </span>
                                          <span>
                                            Janma Rashi: <strong>{rashiName(person.moonRasiIndex)}</strong> (
                                            {person.natalNakshatraName})
                                          </span>
                                          {person.dasha && (
                                            <span>
                                              Dasha:{" "}
                                              <strong>
                                                {[
                                                  person.dasha.mahadasha?.lord,
                                                  person.dasha.antardasha?.lord,
                                                  person.dasha.pratyantardasha?.lord,
                                                ]
                                                  .map((l) => (l ? planetName(l) : "—"))
                                                  .join(" / ")}
                                              </strong>
                                            </span>
                                          )}
                                          {person.bala && (
                                            <span>
                                              Guru: <strong>{person.bala.guruBala}</strong> (H
                                              {person.bala.guruHouseFromMoon}) · Shani:{" "}
                                              <strong>{person.bala.shaniBala}</strong> (H
                                              {person.bala.shaniHouseFromMoon})
                                            </span>
                                          )}
                                        </div>
                                        {person.crossLinks.length > 0 && (
                                          <div className="backtester-pattern-chips">
                                            {person.crossLinks.map((link) => (
                                              <span key={link} className="backtester-status-pill" data-tone="good">
                                                {link}
                                              </span>
                                            ))}
                                          </div>
                                        )}
                                      </>
                                    )}
                                  </div>
                                ),
                            )}

                            {evt.note && <p className="backtester-note">Note: {evt.note}</p>}
                          </div>
                        )}
                      </article>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {(viewMode === "both" || viewMode === "table") && (
            <section className="dasha-lab-panel" aria-labelledby="backtester-table-heading">
              <div className="dasha-lab-section-heading">
                <h2 id="backtester-table-heading">Side-by-Side Research Comparison</h2>
                <p>
                  Compare Dasha, Guru/Shani/Rahu Gochara, Guru Balam, Sade Sati / Ashtama Shani, Ashtakavarga Bindus,
                  and Tarabalam across all events.
                </p>
              </div>
              <div className="dasha-lab-table" role="region" aria-labelledby="backtester-table-heading" tabIndex={0}>
                <table className="backtester-comparison-table">
                  <thead>
                    <tr>
                      <th scope="col">Event &amp; Date</th>
                      <th scope="col">MD / AD / PD</th>
                      <th scope="col">Guru (BAV · SAV)</th>
                      <th scope="col">Shani (BAV · SAV)</th>
                      <th scope="col">Rahu (SAV)</th>
                      <th scope="col">Guru &amp; Shani Bala</th>
                      <th scope="col">Tarabalam &amp; Moon</th>
                      <th scope="col">Confluence &amp; Patterns</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analyses.map(({ event: evt, dasha, gochara, bala, tarabala, patterns, confluence, ageText, error }) => {
                      const guru = gochara?.find((g) => g.planet === "Jupiter");
                      const shani = gochara?.find((g) => g.planet === "Saturn");
                      const rahu = gochara?.find((g) => g.planet === "Rahu");
                      const catMeta = getCategoryMeta(evt.category);

                      const formatGocharaCell = (g: NonNullable<typeof gochara>[number] | undefined) => {
                        if (!g) return "—";
                        const h = reference === "lagna" ? g.houseFromLagna : g.houseFromMoon;
                        const parts = [`${rashiName(g.rasiIndex)}${g.isRetrograde ? " (R)" : ""} · H${h}`];
                        if (g.bavBindus !== null) parts.push(`BAV ${g.bavBindus}`);
                        if (g.savBindus !== null) parts.push(`SAV ${g.savBindus}`);
                        return parts.join(" · ");
                      };

                      return (
                        <tr key={evt.id}>
                          <th scope="row">
                            <div className="backtester-table-event">
                              <strong>{evt.title}</strong>
                              <small>
                                {catMeta.label} · {displayBirthDate(evt.date)}
                                {ageText ? ` (${ageText})` : ""}
                              </small>
                            </div>
                          </th>
                          {error ? (
                            <td colSpan={7}>{error}</td>
                          ) : (
                            <>
                              <td>
                                {dasha
                                  ? [dasha.mahadasha?.lord, dasha.antardasha?.lord, dasha.pratyantardasha?.lord]
                                      .map((lord) => (lord ? planetName(lord) : "—"))
                                      .join(" / ")
                                  : "—"}
                              </td>
                              <td>{formatGocharaCell(guru)}</td>
                              <td>{formatGocharaCell(shani)}</td>
                              <td>{formatGocharaCell(rahu)}</td>
                              <td>
                                {bala
                                  ? `Guru: ${bala.guruBala} (H${bala.guruHouseFromMoon}) · Shani: ${bala.shaniBala} (H${bala.shaniHouseFromMoon})`
                                  : "—"}
                              </td>
                              <td>
                                {tarabala?.result
                                  ? `${tarabala.result.name} (${tarabala.result.isGood ? "Shubha" : "Ashubha"}) · Moon H${tarabala.moonHouseFromNatalMoon}`
                                  : "—"}
                              </td>
                              <td>
                                {confluence ? `${confluence.label} (${confluence.supportive}/${confluence.total})` : "—"}
                                {patterns && patterns.doubleTransitHouses.length > 0
                                  ? ` · DT H${patterns.doubleTransitHouses.join("/")}`
                                  : ""}
                                {patterns && patterns.sandhiAlerts.length > 0 ? " · Sandhi" : ""}
                              </td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
