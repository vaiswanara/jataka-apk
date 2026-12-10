import { useEffect, useState, type FormEvent } from "react";
import { Calendar, CheckCircle2, Clock, HelpCircle, Plus, Trash2, X, XCircle } from "lucide-react";
import {
  addConsultationNote,
  deleteConsultationNote,
  readConsultationNotes,
  updateConsultationOutcome,
  type ConsultationNote,
  type PredictionOutcome,
} from "../lib/consultationNotes";
import { displayBirthDate, type BirthProfile } from "../lib/profiles";
import "../styles/consultationLog.css";

interface ConsultationLogModalProps {
  profile: BirthProfile | null;
  onClose: () => void;
  onNotesChanged?: () => void;
}

const TOPICS = ["General", "Career", "Marriage", "Health", "Finance", "Education", "Property", "Muhurtha", "Others"];

const OUTCOME_META: Record<PredictionOutcome, { label: string; className: string }> = {
  pending: { label: "Pending", className: "outcome-pending" },
  accurate: { label: "Accurate", className: "outcome-accurate" },
  partial: { label: "Partial", className: "outcome-partial" },
  missed: { label: "Missed", className: "outcome-missed" },
};

export default function ConsultationLogModal({
  profile,
  onClose,
  onNotesChanged,
}: ConsultationLogModalProps) {
  const [notes, setNotes] = useState<ConsultationNote[]>([]);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [topic, setTopic] = useState("General");
  const [noteText, setNoteText] = useState("");
  const [predictionText, setPredictionText] = useState("");

  useEffect(() => {
    if (!profile) return;
    setNotes(readConsultationNotes(profile.id));
    setDate(new Date().toISOString().slice(0, 10));
    setTopic("General");
    setNoteText("");
    setPredictionText("");
  }, [profile]);

  if (!profile) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!noteText.trim() && !predictionText.trim()) return;
    addConsultationNote({
      profileId: profile.id,
      date,
      topic,
      note: noteText.trim(),
      prediction: predictionText.trim() || undefined,
      outcome: "pending",
    });
    setNotes(readConsultationNotes(profile.id));
    setNoteText("");
    setPredictionText("");
    onNotesChanged?.();
  };

  const handleOutcome = (id: string, outcome: PredictionOutcome) => {
    updateConsultationOutcome(id, outcome);
    setNotes(readConsultationNotes(profile.id));
  };

  const handleDelete = (id: string) => {
    deleteConsultationNote(id);
    setNotes(readConsultationNotes(profile.id));
    onNotesChanged?.();
  };

  const stats = notes.reduce(
    (acc, n) => {
      acc[n.outcome] += 1;
      return acc;
    },
    { pending: 0, accurate: 0, partial: 0, missed: 0 } as Record<PredictionOutcome, number>,
  );

  return (
    <div
      className="clog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Consultation Log for ${profile.name}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="clog-modal">
        <header className="clog-header">
          <div>
            <h2>Consultation Log — {profile.name}</h2>
            <p className="clog-sub">
              {displayBirthDate(profile.date)} · {profile.time.slice(0, 5)} · {profile.placeName || profile.cityKey}
            </p>
          </div>
          <button type="button" className="clog-close-btn" onClick={onClose} aria-label="Close consultation log">
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="clog-body">
          <form className="clog-form" onSubmit={handleSubmit}>
            <div className="clog-form-row">
              <label className="clog-field">
                <span>Session Date</span>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              </label>
              <label className="clog-field">
                <span>Topic</span>
                <select value={topic} onChange={(e) => setTopic(e.target.value)}>
                  {TOPICS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="clog-field">
              <span>Consultation Notes / Client Question</span>
              <textarea
                rows={2}
                placeholder="What did the client ask? Key chart observations..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
              />
            </label>

            <label className="clog-field">
              <span>Prediction / Timing Given (Optional)</span>
              <input
                type="text"
                placeholder="e.g., Job change likely in Shukra AD (Feb–May 2027)"
                value={predictionText}
                onChange={(e) => setPredictionText(e.target.value)}
              />
            </label>

            <div className="clog-form-actions">
              <button
                type="submit"
                className="clog-add-btn"
                disabled={!noteText.trim() && !predictionText.trim()}
              >
                <Plus size={15} aria-hidden="true" />
                <span>Save Session Note</span>
              </button>
            </div>
          </form>

          {notes.length > 0 && (
            <div className="clog-stats-bar">
              <span>Total: <strong>{notes.length}</strong></span>
              <span className="clog-stat-accurate">Accurate: {stats.accurate}</span>
              <span className="clog-stat-partial">Partial: {stats.partial}</span>
              <span className="clog-stat-pending">Pending: {stats.pending}</span>
            </div>
          )}

          <div className="clog-timeline">
            {notes.length === 0 ? (
              <div className="clog-empty">
                No consultation notes recorded yet for {profile.name}. Add your first session note above.
              </div>
            ) : (
              notes.map((n) => (
                <article key={n.id} className="clog-entry">
                  <div className="clog-entry-head">
                    <span className="clog-entry-date">
                      <Calendar size={13} aria-hidden="true" />
                      {n.date}
                    </span>
                    <span className="clog-topic-pill">{n.topic}</span>
                    <span className={`clog-outcome-badge ${OUTCOME_META[n.outcome].className}`}>
                      {OUTCOME_META[n.outcome].label}
                    </span>
                    <button
                      type="button"
                      className="clog-del-btn"
                      onClick={() => handleDelete(n.id)}
                      title="Delete note"
                      aria-label="Delete consultation note"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>

                  {n.note && <p className="clog-entry-note">{n.note}</p>}
                  {n.prediction && (
                    <p className="clog-entry-pred">
                      <strong>Prediction:</strong> {n.prediction}
                    </p>
                  )}

                  <div className="clog-outcome-row" role="group" aria-label="Mark prediction outcome">
                    <span className="clog-outcome-label">Outcome:</span>
                    {(["pending", "accurate", "partial", "missed"] as const).map((o) => (
                      <button
                        key={o}
                        type="button"
                        className={`clog-outcome-btn${n.outcome === o ? ` active ${OUTCOME_META[o].className}` : ""}`}
                        onClick={() => handleOutcome(n.id, o)}
                      >
                        {o === "pending" && <Clock size={12} aria-hidden="true" />}
                        {o === "accurate" && <CheckCircle2 size={12} aria-hidden="true" />}
                        {o === "partial" && <HelpCircle size={12} aria-hidden="true" />}
                        {o === "missed" && <XCircle size={12} aria-hidden="true" />}
                        <span>{OUTCOME_META[o].label}</span>
                      </button>
                    ))}
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
