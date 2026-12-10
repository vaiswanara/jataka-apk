import { useMemo, useState } from "react";
import { Calendar, ChevronDown, ChevronUp } from "lucide-react";
import type { MahadashaPeriod } from "../lib/jataka";
import "../styles/dashaTimeline.css";

interface DashaLifeTimelineProps {
  mahadashas: MahadashaPeriod[];
  targetDate: string; // YYYY-MM-DD
  onSelectDate: (isoDate: string) => void;
}

const PLANET_COLORS: Record<string, string> = {
  Sun: "#d97706",
  Surya: "#d97706",
  Moon: "#0284c7",
  Chandra: "#0284c7",
  Mars: "#dc2626",
  Kuja: "#dc2626",
  Mangala: "#dc2626",
  Mercury: "#16a34a",
  Budha: "#16a34a",
  Jupiter: "#ca8a04",
  Guru: "#ca8a04",
  Venus: "#db2777",
  Shukra: "#db2777",
  Saturn: "#4f46e5",
  Shani: "#4f46e5",
  Rahu: "#475569",
  Ketu: "#7c3aed",
};

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function shortDate(d: Date): string {
  return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

function midpointDate(start: Date, end: Date): string {
  const mid = new Date((start.getTime() + end.getTime()) / 2);
  return toIsoDate(mid);
}

export default function DashaLifeTimeline({
  mahadashas,
  targetDate,
  onSelectDate,
}: DashaLifeTimelineProps) {
  const [expanded, setExpanded] = useState(false);
  const [inspectedMdIndex, setInspectedMdIndex] = useState<number | null>(null);

  const targetMs = useMemo(() => {
    const parsed = new Date(`${targetDate}T12:00:00`).getTime();
    return Number.isNaN(parsed) ? Date.now() : parsed;
  }, [targetDate]);

  const activeMdIndex = useMemo(() => {
    return mahadashas.findIndex(
      (md) => targetMs >= md.startDate.getTime() && targetMs <= md.endDate.getTime(),
    );
  }, [mahadashas, targetMs]);

  const selectedMdIdx = inspectedMdIndex !== null ? inspectedMdIndex : Math.max(0, activeMdIndex);
  const selectedMd = mahadashas[selectedMdIdx];
  const totalYears = useMemo(
    () => mahadashas.reduce((sum, m) => sum + (m.years || 1), 0) || 120,
    [mahadashas],
  );

  if (mahadashas.length === 0) return null;

  return (
    <section className="ja-card dlt-card" aria-label="Interactive Dasha Life Timeline">
      <button
        type="button"
        className="dlt-toggle-head"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
      >
        <span className="dlt-title">
          <Calendar size={16} aria-hidden="true" />
          <strong>Life Timeline (Dasha Track)</strong>
          {activeMdIndex >= 0 && (
            <span className="dlt-active-pill">
              Active: {mahadashas[activeMdIndex].lord} MD
            </span>
          )}
        </span>
        <span className="dlt-chevron">
          <span>{expanded ? "Hide" : "Explore"}</span>
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
      </button>

      {expanded && (
        <div className="dlt-body">
          <p className="dlt-hint">
            Click any Mahadasha bar to inspect its Antardashas, or click any Antardasha to snap the Analysis Date &amp; Gochara to that period.
          </p>

          <div className="dlt-track" role="list" aria-label="Mahadasha Timeline">
            {mahadashas.map((md, idx) => {
              const widthPct = Math.max(5, ((md.years || 1) / totalYears) * 100);
              const color = PLANET_COLORS[md.lord] || "#6366f1";
              const isActive = idx === activeMdIndex;
              const isSelected = idx === selectedMdIdx;
              return (
                <button
                  key={`${md.lord}-${md.startDate.getTime()}`}
                  type="button"
                  role="listitem"
                  className={`dlt-md-bar${isActive ? " is-active" : ""}${isSelected ? " is-selected" : ""}`}
                  style={{
                    flexBasis: `${widthPct}%`,
                    flexGrow: md.years || 1,
                    ["--dlt-color" as string]: color,
                  }}
                  onClick={() => setInspectedMdIndex(idx)}
                  title={`${md.lord} MD (${shortDate(md.startDate)} – ${shortDate(md.endDate)})`}
                >
                  <span className="dlt-md-lord">{md.lord}</span>
                  <span className="dlt-md-yrs">{md.startDate.getFullYear()}</span>
                </button>
              );
            })}
          </div>

          {selectedMd && (
            <div className="dlt-ad-panel">
              <div className="dlt-ad-head">
                <strong>
                  {selectedMd.lord} Mahadasha
                </strong>
                <span className="dlt-ad-dates">
                  {shortDate(selectedMd.startDate)} – {shortDate(selectedMd.endDate)}
                </span>
                <button
                  type="button"
                  className="dlt-jump-btn"
                  onClick={() => onSelectDate(midpointDate(selectedMd.startDate, selectedMd.endDate))}
                >
                  Snap Date to Midpoint
                </button>
              </div>

              <div className="dlt-ad-grid">
                {selectedMd.antardashas.map((ad) => {
                  const isAdActive = targetMs >= ad.startDate.getTime() && targetMs <= ad.endDate.getTime();
                  const color = PLANET_COLORS[ad.lord] || "#6366f1";
                  return (
                    <button
                      key={`${ad.lord}-${ad.startDate.getTime()}`}
                      type="button"
                      className={`dlt-ad-chip${isAdActive ? " is-active" : ""}`}
                      style={{ ["--dlt-color" as string]: color }}
                      onClick={() => onSelectDate(midpointDate(ad.startDate, ad.endDate))}
                      title={`Jump Analysis Date to ${ad.fullName} (${shortDate(ad.startDate)} – ${shortDate(ad.endDate)})`}
                    >
                      <span className="dlt-ad-dot" />
                      <span className="dlt-ad-name">{ad.lord}</span>
                      <span className="dlt-ad-range">
                        {shortDate(ad.startDate)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
