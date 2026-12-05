import { useState, useRef, type ChangeEvent, type FormEvent, type RefObject } from "react";
import { ChevronDown, ChevronUp, Download, Upload } from "lucide-react";
import type { SunriseEvent } from "../lib/sunriseEventRules";
import {
  createSingleProfileBackup,
  downloadJsonFile,
  restoreSingleProfileBackup,
} from "../lib/sunriseSavedSearches";
import type { FinderProfile } from "../lib/sunriseFinderConditions";

type Props = {
  dialog: RefObject<HTMLDialogElement | null>;
  event: SunriseEvent;
  eventLabel: string;
  profiles: FinderProfile[];
  activeProfileId: string;
  onSelect: (id: string) => void;
  onAdd: (label: string, copyFromId: string) => void;
  onImport: (profile: FinderProfile) => void;
  onUpdate: (profiles: FinderProfile[]) => void;
  onDelete: (id: string) => void;
  onExportBackup?: (profile: FinderProfile) => unknown;
  onRestoreBackup?: (input: unknown) => FinderProfile;
};

function parseProfileImportText(rawText: string): unknown {
  const trimmed = rawText.trim().replace(/^\uFEFF/, "");
  if (!trimmed) throw new Error("Empty profile input.");

  // 1. Direct JSON
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      return JSON.parse(trimmed);
    } catch { /* fall through to code-block / brace extraction */ }
  }

  // 2. Extract from the last ```json ... ``` or ``` ... ``` block (common with NotebookLM / ChatGPT)
  const fenceMatches = [...trimmed.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
  for (let i = fenceMatches.length - 1; i >= 0; i--) {
    try {
      return JSON.parse(fenceMatches[i][1].trim());
    } catch { /* try earlier fence */ }
  }

  // 3. Extract from the last `{`..`}` block if trailing text/prose was pasted
  const lastBrace = trimmed.lastIndexOf("}");
  if (lastBrace !== -1) {
    let searchFrom = 0;
    while (searchFrom < lastBrace) {
      const openBrace = trimmed.indexOf("{", searchFrom);
      if (openBrace === -1 || openBrace > lastBrace) break;
      try {
        return JSON.parse(trimmed.slice(openBrace, lastBrace + 1));
      } catch {
        searchFrom = openBrace + 1;
      }
    }
  }

  // 4. Legacy base64 share code
  return JSON.parse(decodeURIComponent(escape(atob(trimmed))));
}

export default function FinderProfileManager({
  dialog,
  event,
  eventLabel,
  profiles,
  activeProfileId,
  onSelect,
  onAdd,
  onImport,
  onUpdate,
  onDelete,
  onExportBackup,
  onRestoreBackup,
}: Props) {
  const [label, setLabel] = useState("");
  const [editing, setEditing] = useState<string>();
  const [copyFromId, setCopyFromId] = useState<string>("default");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  function reset() {
    setLabel("");
    setEditing(undefined);
    setCopyFromId(activeProfileId || "default");
    setPasteOpen(false);
    setPasteText("");
    setStatus("");
    setError("");
  }

  async function copyProfileShareCode() {
    try {
      const activeProf = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];
      if (!activeProf) return;
      const backup = onExportBackup
        ? onExportBackup(activeProf)
        : createSingleProfileBackup(event, activeProf, eventLabel);
      const code = btoa(unescape(encodeURIComponent(JSON.stringify(backup))));
      try {
        await navigator.clipboard.writeText(code);
        setStatus(`Copied share code for profile "${activeProf.label}"!`);
      } catch {
        window.prompt(`Copy share code for profile "${activeProf.label}":`, code);
        setStatus(`Share code ready for profile "${activeProf.label}".`);
      }
      setError("");
    } catch {
      setError("Failed to generate profile code.");
      setStatus("");
    }
  }

  function importProfileShareCode(rawInput?: string) {
    const raw = rawInput ?? pasteText;
    if (!raw?.trim()) return;
    try {
      const json = parseProfileImportText(raw);
      const imported = onRestoreBackup
        ? onRestoreBackup(json)
        : restoreSingleProfileBackup(json, event).profile;
      onImport(imported);
      setStatus(`Profile "${imported.label}" imported from profile code!`);
      setError("");
      setPasteOpen(false);
      setPasteText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid or corrupt Profile Code.");
      setStatus("");
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = label.trim();
    if (!name) {
      setError("Enter a profile name.");
      return;
    }
    if (profiles.some(({ id, label: pLabel }) => id !== editing && pLabel.toLowerCase() === name.toLowerCase())) {
      setError("A profile with that name already exists for this event.");
      return;
    }
    try {
      if (editing) {
        onUpdate(profiles.map((p) => p.id === editing ? { ...p, label: name } : p));
        setStatus(`Profile renamed to "${name}".`);
      } else {
        onAdd(name, copyFromId);
        setStatus(`Profile "${name}" added.`);
      }
      reset();
    } catch {
      setError("Could not save the profile. Browser storage may be full or unavailable.");
    }
  }

  function handleExport(profile: FinderProfile) {
    try {
      const backup = onExportBackup
        ? onExportBackup(profile)
        : createSingleProfileBackup(event, profile, eventLabel);
      const safeEvent = event.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
      const safeLabel = profile.label.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
      downloadJsonFile(`ejataka-profile-${safeEvent}-${safeLabel}.json`, backup);
      setStatus(`Exported profile "${profile.label}".`);
      setError("");
    } catch {
      setError(`Could not export profile "${profile.label}".`);
      setStatus("");
    }
  }

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const json = parseProfileImportText(text);
      const imported = onRestoreBackup
        ? onRestoreBackup(json)
        : restoreSingleProfileBackup(json, event).profile;
      onImport(imported);
      setStatus(`Profile "${imported.label}" imported successfully!`);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import the profile.");
      setStatus("");
    }
  }

  function move(index: number, direction: -1 | 1) {
    const next = [...profiles];
    const destination = index + direction;
    if (destination < 0 || destination >= next.length) return;
    [next[index], next[destination]] = [next[destination], next[index]];
    onUpdate(next);
  }

  return (
    <dialog ref={dialog} className="finder-condition-dialog finder-saved-dialog" aria-labelledby="finder-profiles-title" onClose={reset}>
      <div className="finder-condition-content">
        <h2 id="finder-profiles-title">Manage Profiles · {eventLabel}</h2>
        <form className="finder-save-current" onSubmit={submit}>
          <label>
            {editing ? "Edit profile name" : "New profile name"}
            <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} required placeholder="e.g. Muhurtha Chintamani, BPHS..." />
          </label>
          <button type="submit">{editing ? "Save Changes" : "Add Profile"}</button>
          {editing && <button type="button" onClick={reset}>Cancel</button>}

          {!editing && (
            <label className="finder-profile-copy-field">
              <span>Copy conditions from:</span>
              <select value={copyFromId} onChange={(e) => setCopyFromId(e.target.value)}>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </label>
          )}
        </form>

        <div className="finder-profile-top-actions">
          <button
            type="button"
            className="finder-profile-import-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} aria-hidden="true" /> Import Profile (JSON)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={handleFile}
          />
          <button
            type="button"
            className="finder-profile-import-btn"
            onClick={copyProfileShareCode}
            title="Copy active profile share code to clipboard"
          >
            📋 Copy Profile Code
          </button>
          <button
            type="button"
            className="finder-profile-import-btn"
            onClick={() => {
              setPasteOpen((prev) => !prev);
              setError("");
              setStatus("");
            }}
            title="Import a profile from JSON or share code text"
          >
            📥 Import Profile Code
          </button>
        </div>

        {pasteOpen && (
          <div className="finder-save-current" style={{ flexDirection: "column", alignItems: "stretch", gap: "0.5rem" }}>
            <label>
              Paste Profile JSON or Share Code
              <textarea
                rows={5}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder='Paste {"type": "jataka-analyzer-single-profile", ...} or share code here...'
                style={{ width: "100%", fontFamily: "monospace", fontSize: "0.85rem" }}
              />
            </label>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button type="button" onClick={() => importProfileShareCode()} disabled={!pasteText.trim()}>
                Import Pasted Code
              </button>
              <button type="button" onClick={() => { setPasteOpen(false); setPasteText(""); }}>
                Cancel
              </button>
            </div>
          </div>
        )}

        <p>Condition profiles allow saving distinct classical rule sets or traditions (e.g. Muhurtha Chintamani, BPHS) for this event.</p>
        {status && <p role="status" className="finder-success">{status}</p>}
        {error && <p role="alert" className="finder-error">{error}</p>}

        <ul className="finder-saved-list">
          {profiles.map(({ id, label: profileLabel, isBuiltIn }, index) => {
            const isActive = id === activeProfileId;
            const isDefault = id === "default" || Boolean(isBuiltIn);
            const isProtected = isDefault || event === "preset";
            return (
              <li key={id}>
                <div>
                  <strong>{profileLabel}</strong>
                  {isActive && <span className="finder-active-badge">Active</span>}
                  {isDefault && <span>Built-in</span>}
                </div>
                <div className="finder-save-toolbar">
                  {!isActive && (
                    <button type="button" onClick={() => onSelect(id)}>
                      Use
                    </button>
                  )}
                  <button type="button" aria-label={`Move ${profileLabel} up`} disabled={index === 0} onClick={() => move(index, -1)}>
                    <ChevronUp size={16} aria-hidden="true" />
                  </button>
                  <button type="button" aria-label={`Move ${profileLabel} down`} disabled={index === profiles.length - 1} onClick={() => move(index, 1)}>
                    <ChevronDown size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    title={`Export "${profileLabel}" profile as JSON`}
                    onClick={() => handleExport({ id, label: profileLabel, isBuiltIn })}
                  >
                    <Download size={14} aria-hidden="true" /> Export
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(id);
                      setLabel(profileLabel);
                      setError("");
                      setStatus("");
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={isProtected || profiles.length === 1}
                    title={isProtected ? "Preset/built-in profile cannot be deleted" : undefined}
                    onClick={() => {
                      if (isProtected) return;
                      if (window.confirm(`Delete profile "${profileLabel}"? Its saved conditions will be removed.`)) {
                        onDelete(id);
                        if (editing === id) reset();
                      }
                    }}
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <form method="dialog" className="finder-condition-footer">
        <button type="submit">Done</button>
      </form>
    </dialog>
  );
}
