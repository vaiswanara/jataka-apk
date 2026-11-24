import { useState, useRef, type RefObject } from "react";
import { Download, Upload } from "lucide-react";
import {
  createFinderDataBackup,
  downloadJsonFile,
  newFinderSearchId,
  readSavedFinderSearches,
  restoreFinderDataBackup,
  writeSavedFinderSearches,
  type FinderReport,
  type SavedFinderSearch,
} from "../lib/sunriseSavedSearches";

export default function SavedFinderSearchesDialog({ dialog, report, eventLabel, onLoad }: {
  dialog: RefObject<HTMLDialogElement | null>; report?: FinderReport; eventLabel: string; onLoad: (report: FinderReport) => void;
}) {
  const [searches, setSearches] = useState(readSavedFinderSearches);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  function updateSearches(update: (current: SavedFinderSearch[]) => SavedFinderSearch[], message: string) {
    try {
      const next = update(readSavedFinderSearches());
      writeSavedFinderSearches(next);
      setSearches(next);
      setError("");
      setStatus(message);
      return true;
    } catch {
      setError("Could not update saved searches. Browser storage may be full or unavailable.");
      return false;
    }
  }

  function save() {
    if (!report) return;
    const timeRange = report.fromTime || report.toTime ? ` (${report.fromTime || "Sunrise"} - ${report.toTime || "Sunset"})` : "";
    const label = name.trim() || `${eventLabel} · ${report.place.name} · ${report.from}${timeRange}`;
    if (updateSearches((current) => [{ id: newFinderSearchId(), name: label, report: { ...report, eventLabel } }, ...current],
      "Search saved.")) setName("");
  }

  return <dialog ref={dialog} className="finder-condition-dialog finder-saved-dialog" aria-labelledby="finder-saved-title"
    onClose={() => { setName(""); setError(""); setStatus(""); }}>
    <div className="finder-condition-content">
      <h2 id="finder-saved-title">Manage Search Results</h2>
      {report && <form className="finder-save-current" onSubmit={(event) => { event.preventDefault(); save(); }}>
        <label>Search name<input value={name} onChange={(event) => setName(event.target.value)}
          placeholder="Optional name" maxLength={120} /></label>
        <button type="submit">Save Current Search</button>
      </form>}
      <div className="finder-saved-backup-toolbar">
        <button
          type="button"
          disabled={searches.length === 0}
          onClick={() => {
            const today = new Date().toISOString().slice(0, 10);
            downloadJsonFile(`ejataka-muhurtha-data-${today}.json`, createFinderDataBackup());
            setStatus("Muhurtha searches backup downloaded.");
            setError("");
          }}
        >
          <Download size={14} aria-hidden="true" /> Export Searches (JSON)
        </button>
        <button type="button" onClick={() => fileInputRef.current?.click()}>
          <Upload size={14} aria-hidden="true" /> Import Searches (JSON)
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            try {
              const count = restoreFinderDataBackup(await file.text());
              setSearches(readSavedFinderSearches());
              setStatus(`Restored ${count} searches successfully.`);
              setError("");
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not restore searches.");
              setStatus("");
            }
          }}
        />
      </div>
      {error ? <p role="alert" className="finder-error">{error}</p> : <p role="status">{status}</p>}
      {searches.length === 0 ? <p>No saved searches yet.</p> : <ul className="finder-saved-list">
        {searches.map(({ id, name: label, report: saved }) => {
          const timeRange = saved.fromTime || saved.toTime ? ` (${saved.fromTime || "Sunrise"} - ${saved.toTime || "Sunset"})` : "";
          return <li key={id}>
            <div><strong>{label}</strong><span>{saved.place.name} · {saved.from} to {saved.to}{timeRange}</span></div>
            <div className="finder-save-toolbar">
              <button type="button" onClick={() => { onLoad(saved); dialog.current?.close(); }}>Load</button>
              <button type="button" onClick={() => {
                if (window.confirm(`Delete the saved search "${label}"?`)) {
                  updateSearches((current) => current.filter((item) => item.id !== id), "Search deleted.");
                }
              }}>Delete</button>
            </div>
          </li>;
        })}
      </ul>}
    </div>
    <form method="dialog" className="finder-condition-footer"><button type="submit">Done</button></form>
  </dialog>;
}
