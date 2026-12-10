import { useState, useRef, type ChangeEvent, type FormEvent, type RefObject } from "react";
import { ChevronDown, ChevronUp, Download, Link2, Pencil, RefreshCw, Trash2, Upload } from "lucide-react";
import type { SunriseEvent } from "../lib/sunriseEventRules";
import { downloadProfileJsonFile, parseProfileImportText } from "../lib/profileImportParser";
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
  onImportFromUrl?: (url: string, existingProfileId?: string) => Promise<void>;
  onSyncAll?: () => Promise<number>;
};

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
  onImportFromUrl,
  onSyncAll,
}: Props) {
  const [label, setLabel] = useState("");
  const [editing, setEditing] = useState<string>();
  const [copyFromId, setCopyFromId] = useState<string>("default");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [urlOpen, setUrlOpen] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isPresetTopic = event === "preset";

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

  function downloadValidatedPastedJson() {
    if (!pasteText.trim()) return;
    try {
      const json = parseProfileImportText(pasteText);
      const imported = onRestoreBackup
        ? onRestoreBackup(json)
        : restoreSingleProfileBackup(json, event).profile;
      downloadProfileJsonFile(json, imported.label || eventLabel || "profile");
      setStatus(`Validated & downloaded "${imported.label || "profile"}.json"!`);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid JSON — please check the pasted text.");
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
        {isPresetTopic ? (
          <p>Preset profiles are managed by the administrator. Creating, renaming, importing, or deleting profiles is disabled here.</p>
        ) : (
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
        )}

        <div className="finder-profile-top-actions">
          {!isPresetTopic && (
            <>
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
            </>
          )}
          <button
            type="button"
            className="finder-profile-import-btn"
            onClick={copyProfileShareCode}
            title="Copy active profile share code to clipboard"
          >
            📋 Copy Profile Code
          </button>
          {!isPresetTopic && (
            <button
              type="button"
              className="finder-profile-import-btn"
              onClick={() => {
                setPasteOpen((prev) => !prev);
                setUrlOpen(false);
                setError("");
                setStatus("");
              }}
              title="Import a profile from JSON or share code text"
            >
              📥 Import Profile Code
            </button>
          )}
          {!isPresetTopic && onImportFromUrl && (
            <button
              type="button"
              className="finder-profile-import-btn"
              onClick={() => {
                setUrlOpen((prev) => !prev);
                setPasteOpen(false);
                setError("");
                setStatus("");
              }}
              title="Link and import a profile directly from a GitHub Raw JSON URL"
            >
              🔗 Import GitHub URL
            </button>
          )}
          {onSyncAll && (
            <button
              type="button"
              className="finder-profile-import-btn"
              disabled={syncing}
              onClick={async () => {
                setSyncing(true);
                setError("");
                setStatus("");
                try {
                  const count = await onSyncAll();
                  setStatus(count > 0 ? `Synced ${count} GitHub/remote profile(s).` : "All GitHub profiles are up to date.");
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Failed to sync GitHub profiles.");
                } finally {
                  setSyncing(false);
                }
              }}
              title="Sync all GitHub & remote preset profiles"
            >
              {syncing ? "⏳ Syncing..." : "↻ Sync GitHub"}
            </button>
          )}
        </div>

        {!isPresetTopic && urlOpen && onImportFromUrl && (
          <div className="finder-save-current" style={{ flexDirection: "column", alignItems: "stretch", gap: "0.5rem" }}>
            <label>
              GitHub JSON / Raw URL
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://raw.githubusercontent.com/.../yogas.json"
                style={{ width: "100%", fontFamily: "monospace", fontSize: "0.85rem" }}
              />
            </label>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <button
                type="button"
                disabled={!urlInput.trim() || syncing}
                onClick={async () => {
                  setSyncing(true);
                  setError("");
                  setStatus("");
                  try {
                    await onImportFromUrl(urlInput.trim());
                    setUrlInput("");
                    setUrlOpen(false);
                    setStatus("Imported & linked GitHub profile.");
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Failed to import from URL.");
                  } finally {
                    setSyncing(false);
                  }
                }}
              >
                {syncing ? "⏳ Importing..." : "Import & Link"}
              </button>
              <button type="button" onClick={() => { setUrlOpen(false); setUrlInput(""); }}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {!isPresetTopic && pasteOpen && (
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
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <button type="button" onClick={() => importProfileShareCode()} disabled={!pasteText.trim()}>
                Import Pasted Code
              </button>
              <button type="button" onClick={downloadValidatedPastedJson} disabled={!pasteText.trim()}>
                ⬇ Validate &amp; Download .json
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
          {profiles.map((profile, index) => {
            const { id, label: profileLabel, isBuiltIn, sourceUrl, sourceKind } = profile;
            const isActive = id === activeProfileId;
            const isDefault = id === "default" || Boolean(isBuiltIn);
            const isProtected = isDefault || isPresetTopic;
            return (
              <li key={id}>
                <div>
                  <strong>{profileLabel}</strong>
                  {isActive && <span className="finder-active-badge">Active</span>}
                  {sourceUrl && <span className="finder-github-badge">{sourceKind === "shared" ? "Shared" : "GitHub"}</span>}
                  {isDefault && <span>Built-in</span>}
                </div>
                <div className="finder-save-toolbar">
                  {!isActive && (
                    <button type="button" onClick={() => onSelect(id)}>
                      Use
                    </button>
                  )}
                  {sourceUrl && (
                    <button
                      type="button"
                      aria-label={`Copy share link for "${profileLabel}"`}
                      title={`Copy share link for "${profileLabel}"`}
                      onClick={async () => {
                        const shareLink = `${window.location.origin}${window.location.pathname}?page=jataka-analyzer&profileUrl=${encodeURIComponent(sourceUrl)}`;
                        try {
                          await navigator.clipboard.writeText(shareLink);
                          setStatus(`Copied share link for "${profileLabel}"!`);
                        } catch {
                          window.prompt(`Copy share link for "${profileLabel}":`, shareLink);
                          setStatus(`Share link ready for "${profileLabel}".`);
                        }
                        setError("");
                      }}
                    >
                      <Link2 size={14} aria-hidden="true" /> <span className="finder-btn-label">Share</span>
                    </button>
                  )}
                  {sourceUrl && onImportFromUrl && (
                    <button
                      type="button"
                      disabled={syncing}
                      aria-label={`Sync "${profileLabel}" from GitHub`}
                      title={`Refresh "${profileLabel}" from GitHub`}
                      onClick={async () => {
                        setSyncing(true);
                        setError("");
                        setStatus("");
                        try {
                          await onImportFromUrl(sourceUrl, id);
                          setStatus(`Synced "${profileLabel}" from GitHub.`);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Failed to sync profile.");
                        } finally {
                          setSyncing(false);
                        }
                      }}
                    >
                      <RefreshCw size={14} aria-hidden="true" /> <span className="finder-btn-label">Sync</span>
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
                    aria-label={`Export "${profileLabel}" profile as JSON`}
                    title={`Export "${profileLabel}" profile as JSON`}
                    onClick={() => handleExport({ id, label: profileLabel, isBuiltIn })}
                  >
                    <Download size={14} aria-hidden="true" /> <span className="finder-btn-label">Export</span>
                  </button>
                  {!isPresetTopic && (
                    <button
                      type="button"
                      aria-label={`Edit "${profileLabel}"`}
                      title={`Edit "${profileLabel}"`}
                      onClick={() => {
                        setEditing(id);
                        setLabel(profileLabel);
                        setError("");
                        setStatus("");
                      }}
                    >
                      <Pencil size={14} aria-hidden="true" /> <span className="finder-btn-label">Edit</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isProtected || profiles.length === 1}
                    aria-label={`Delete "${profileLabel}"`}
                    title={isProtected ? "Preset/built-in profile cannot be deleted" : `Delete "${profileLabel}"`}
                    onClick={() => {
                      if (isProtected) return;
                      if (window.confirm(`Delete profile "${profileLabel}"? Its saved conditions will be removed.`)) {
                        onDelete(id);
                        if (editing === id) reset();
                      }
                    }}
                  >
                    <Trash2 size={14} aria-hidden="true" /> <span className="finder-btn-label">Delete</span>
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
