import { useState, useRef, useEffect, type ChangeEvent, type FormEvent } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Link2,
  Pencil,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { downloadJsonFile } from "../lib/sunriseSavedSearches";
import type { MatchProfile } from "../lib/matchConditions";
import { downloadProfileJsonFile, parseProfileImportText } from "../lib/profileImportParser";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  profiles: MatchProfile[];
  activeProfileId: string;
  isPresetTopic?: boolean;
  onSelect: (id: string) => void;
  onAdd: (name: string, copyFromId: string) => void;
  onUpdate: (profiles: MatchProfile[]) => void;
  onDelete: (id: string) => void;
  onImport: (profile: MatchProfile) => void;
  onImportFromUrl?: (url: string, existingProfileId?: string) => Promise<void>;
  onSyncAll?: () => Promise<number>;
  onCopyToTopic?: (profile: MatchProfile, targetTopicId: string) => void;
  copyTargetTopics?: { id: string; label: string }[];
};

export default function MatchFinderProfileManager({
  isOpen,
  onClose,
  profiles,
  activeProfileId,
  isPresetTopic = false,
  onSelect,
  onAdd,
  onUpdate,
  onDelete,
  onImport,
  onImportFromUrl,
  onSyncAll,
  onCopyToTopic,
  copyTargetTopics,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [editAuthor, setEditAuthor] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editingId, setEditingId] = useState<string>();
  const [copyFromId, setCopyFromId] = useState<string>(activeProfileId || profiles[0]?.id || "default");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [urlOpen, setUrlOpen] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [copyingProfileId, setCopyingProfileId] = useState<string | null>(null);
  const [copyTargetTopicId, setCopyTargetTopicId] = useState<string>("");

  // Synchronize modal open state
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        try {
          dialog.showModal();
        } catch {
          dialog.setAttribute("open", "");
        }
      }
    } else {
      if (dialog.open) {
        try {
          dialog.close();
        } catch {
          dialog.removeAttribute("open");
        }
      }
    }
  }, [isOpen]);

  // Global escape key listener
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isOpen]);

  function reset() {
    setName("");
    setEditAuthor("");
    setEditDescription("");
    setEditingId(undefined);
    setCopyFromId(activeProfileId || profiles[0]?.id || "default");
    setPasteOpen(false);
    setPasteText("");
    setUrlOpen(false);
    setUrlInput("");
    setCopyingProfileId(null);
    setCopyTargetTopicId("");
    setStatus("");
    setError("");
  }

  function handleClose() {
    reset();
    onClose();
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Please enter a profile name.");
      return;
    }

    if (
      profiles.some(
        (p) => p.id !== editingId && p.name.toLowerCase() === trimmed.toLowerCase(),
      )
    ) {
      setError("A profile with that name already exists.");
      return;
    }

    try {
      if (editingId) {
        const cleanAuthor = editAuthor.trim();
        const cleanDescription = editDescription.trim();
        const today = new Date().toISOString().slice(0, 10);
        onUpdate(
          profiles.map((p) => {
            if (p.id !== editingId) return p;
            const updated: MatchProfile = { ...p, name: trimmed, updatedAt: today };
            if (cleanAuthor) updated.author = cleanAuthor;
            else delete updated.author;
            if (cleanDescription) updated.description = cleanDescription;
            else delete updated.description;
            return updated;
          }),
        );
        setStatus(`Updated profile "${trimmed}".`);
      } else {
        onAdd(trimmed, copyFromId);
        setStatus(`Profile "${trimmed}" created successfully.`);
      }
      reset();
    } catch {
      setError("Could not save the profile. Storage may be unavailable.");
    }
  }

  function handleExport(profile: MatchProfile) {
    try {
      const safeName = profile.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
      const exportData = {
        type: "match-finder-profile",
        version: 1,
        exportedAt: new Date().toISOString(),
        profile,
      };
      downloadJsonFile(`match-finder-profile-${safeName}.json`, exportData);
      setStatus(`Exported profile "${profile.name}".`);
      setError("");
    } catch {
      setError(`Could not export profile "${profile.name}".`);
      setStatus("");
    }
  }

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const importedProf: MatchProfile = parsed.profile || parsed;

      if (!importedProf.name || !importedProf.rules) {
        throw new Error("Invalid Match Profile JSON file.");
      }

      const newId = `imported-${Date.now()}`;
      const uniqueName = profiles.some(
        (p) => p.name.toLowerCase() === importedProf.name.toLowerCase(),
      )
        ? `${importedProf.name} (Imported)`
        : importedProf.name;

      const finalized: MatchProfile = {
        ...importedProf,
        id: newId,
        name: uniqueName,
        isBuiltIn: false,
      };

      onImport(finalized);
      setStatus(`Profile "${uniqueName}" imported successfully!`);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import the profile.");
      setStatus("");
    }
  }

  async function copyProfileShareCode() {
    try {
      const activeProf =
        profiles.find((p) => p.id === activeProfileId) || profiles[0];
      if (!activeProf) return;

      const exportData = {
        type: "match-finder-profile",
        version: 1,
        profile: activeProf,
      };
      const code = btoa(unescape(encodeURIComponent(JSON.stringify(exportData))));
      try {
        await navigator.clipboard.writeText(code);
        setStatus(`Copied share code for profile "${activeProf.name}"!`);
      } catch {
        window.prompt(`Copy share code for profile "${activeProf.name}":`, code);
        setStatus(`Share code ready for profile "${activeProf.name}".`);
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
      const json = parseProfileImportText(raw) as { profile?: MatchProfile } & Partial<MatchProfile>;
      const importedProf: MatchProfile = (json.profile || json) as MatchProfile;

      if (!importedProf.name || !importedProf.rules) {
        throw new Error("Invalid Match Profile JSON.");
      }

      const newId = `shared-${Date.now()}`;
      const uniqueName = profiles.some(
        (p) => p.name.toLowerCase() === importedProf.name.toLowerCase(),
      )
        ? `${importedProf.name} (Shared)`
        : importedProf.name;

      const finalized: MatchProfile = {
        ...importedProf,
        id: newId,
        name: uniqueName,
        isBuiltIn: false,
      };

      onImport(finalized);
      setStatus(`Profile "${uniqueName}" imported from pasted code!`);
      setError("");
      setPasteOpen(false);
      setPasteText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid or corrupt Match Finder Profile Code.");
      setStatus("");
    }
  }

  function downloadValidatedPastedJson() {
    if (!pasteText.trim()) return;
    try {
      const json = parseProfileImportText(pasteText) as { profile?: MatchProfile } & Partial<MatchProfile>;
      const importedProf: MatchProfile = (json.profile || json) as MatchProfile;
      if (!importedProf.name || !importedProf.rules) {
        throw new Error("Invalid Match Profile JSON (requires name and rules).");
      }
      downloadProfileJsonFile(json, importedProf.name || "match-profile");
      setStatus(`Validated & downloaded "${importedProf.name}.json"!`);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid JSON — please check the pasted text.");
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

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      className="finder-condition-dialog finder-saved-dialog mf-settings-modal"
      aria-labelledby="mf-profiles-title"
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          handleClose();
        }
      }}
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
    >
      <div className="finder-condition-content">
        <div className="mf-dialog-header">
          <div className="mf-dialog-header-text">
            <h2 id="mf-profiles-title">📋 Manage Rules Profiles</h2>
            <div className="mf-dialog-header-badges">
              <span className="mf-dialog-badge">
                Active:{" "}
                <strong>
                  {profiles.find((p) => p.id === activeProfileId)?.name ||
                    "Standard"}
                </strong>
              </span>
              <span className="mf-dialog-badge">
                Total Profiles: <strong>{profiles.length}</strong>
              </span>
            </div>
          </div>
          <button
            type="button"
            className="mf-dialog-close-btn"
            onClick={handleClose}
            aria-label="Close Profile Manager"
            title="Close"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <p className="mf-dialog-description">
          Profiles allow you to save and sort custom marriage rules, specific
          classical traditions (e.g. Muhurtha Chintamani, B.V. Raman, Dvadashakuta),
          and personal preferences.
        </p>

        {/* Add / Edit Profile Form */}
        {isPresetTopic ? (
          <p>Preset profiles are managed by the administrator. Creating, renaming, importing, or deleting profiles is disabled here.</p>
        ) : (
          <form className="finder-save-current" onSubmit={handleSubmit}>
            <label>
              {editingId ? "Edit Profile Name" : "New Profile Name"}
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                required
                placeholder="e.g. My Custom Family Tradition, BPHS Strict..."
              />
            </label>
            <button type="submit">
              {editingId ? "Save Changes" : "Add Profile"}
            </button>
            {editingId && (
              <button type="button" onClick={reset}>
                Cancel
              </button>
            )}

            {editingId && (
              <>
                <label>
                  Author (optional)
                  <input
                    value={editAuthor}
                    onChange={(e) => setEditAuthor(e.target.value)}
                    maxLength={80}
                    placeholder="e.g. Sharma, Student Name..."
                  />
                </label>
                <label>
                  Notes / Description (optional)
                  <input
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    maxLength={160}
                    placeholder="e.g. Custom Ashtakoota & Kuja rules..."
                  />
                </label>
              </>
            )}

            {!editingId && (
              <label className="finder-profile-copy-field">
                <span>Copy conditions from:</span>
                <select
                  value={copyFromId}
                  onChange={(e) => setCopyFromId(e.target.value)}
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </form>
        )}

        {/* Top Action Bar (Import / Export Code / URL / Sync) */}
        <div className="finder-profile-top-actions">
          {!isPresetTopic && (
            <>
              <button
                type="button"
                className="finder-profile-import-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} aria-hidden="true" /> Import (JSON)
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
            <Copy size={14} aria-hidden="true" /> Copy Code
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
              title="Paste JSON from NotebookLM / AI to validate, import, or download"
            >
              <Download size={14} aria-hidden="true" /> Import Code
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
              title="Import and link a profile from a GitHub Raw or public Google Drive JSON URL"
            >
              🔗 Import URL (GitHub / GDrive)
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
                  setStatus(count > 0 ? `Synced ${count} linked profile(s) across all topics.` : "All linked profiles are up to date.");
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Failed to sync linked profiles.");
                } finally {
                  setSyncing(false);
                }
              }}
              title="Sync all GitHub, Google Drive, and remote preset profiles across all topics"
            >
              {syncing ? "⏳ Syncing..." : "↻ Sync All"}
            </button>
          )}
        </div>

        {!isPresetTopic && urlOpen && onImportFromUrl && (
          <div className="finder-save-current" style={{ flexDirection: "column", alignItems: "stretch", gap: "0.5rem" }}>
            <label>
              GitHub Raw or Google Drive URL
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://drive.google.com/file/d/... or https://raw.githubusercontent.com/..."
                style={{ width: "100%", fontFamily: "monospace", fontSize: "0.85rem" }}
              />
            </label>
            <p className="finder-profile-url-tip">
              Google Drive tip: Upload your <code>.json</code> → Share → <strong>Anyone with the link</strong> → paste URL here. Use Drive&apos;s <em>Manage versions</em> when updating so the same link keeps working for <strong>Sync</strong>.
            </p>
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
                    setStatus("Imported & linked profile URL.");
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
              Paste Match Profile JSON or Share Code
              <textarea
                rows={5}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder='Paste {"type": "match-finder-profile", ...} or NotebookLM code block here...'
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

        {status && <p role="status" className="finder-success">{status}</p>}
        {error && <p role="alert" className="finder-error">{error}</p>}

        {/* Saved Profiles List with Sort / Use / Edit / Delete */}
        <ul className="finder-saved-list">
          {profiles.map((p, index) => {
            const isActive = p.id === activeProfileId;
            const isDefault =
              p.id === "default" ||
              p.id === "standard-chintamani" ||
              Boolean(p.isBuiltIn);
            const isProtected = isDefault || isPresetTopic;
            const isDriveSource = p.sourceKind === "gdrive" || Boolean(p.sourceUrl && /drive\.google\.com/i.test(p.sourceUrl));
            const sourceBadgeLabel = isDriveSource ? "GDrive" : p.sourceKind === "shared" ? "Shared" : "GitHub";
            const sourceProviderName = isDriveSource ? "Google Drive" : "GitHub";
            const metaParts = [p.author ? `By ${p.author}` : "", p.updatedAt ? `Updated ${p.updatedAt}` : ""].filter(Boolean);
            const isCopying = copyingProfileId === p.id;

            return (
              <li key={p.id} className={isCopying ? "finder-profile-row-copying" : undefined}>
                <div className="mf-profile-item-info">
                  <div className="mf-profile-item-header">
                    <strong className="mf-profile-name">{p.name}</strong>
                    {isActive && (
                      <span className="finder-active-badge">Active</span>
                    )}
                    {p.sourceUrl && (
                      <span className="finder-github-badge">{sourceBadgeLabel}</span>
                    )}
                    {isDefault && (
                      <span className="mf-default-badge">Default</span>
                    )}
                  </div>
                  {(metaParts.length > 0 || p.description) && (
                    <span className="mf-profile-desc">
                      {metaParts.length > 0 && <span>{metaParts.join(" · ")}</span>}
                      {metaParts.length > 0 && p.description && <span> — </span>}
                      {p.description}
                    </span>
                  )}
                </div>
                <div className="finder-save-toolbar mf-profile-actions">
                  {!isActive && (
                    <button
                      type="button"
                      className="mf-icon-btn mf-btn-use"
                      onClick={() => onSelect(p.id)}
                      title="Activate this profile"
                      aria-label={`Activate ${p.name}`}
                    >
                      <Check size={16} aria-hidden="true" />
                    </button>
                  )}
                  {p.sourceUrl && (
                    <button
                      type="button"
                      className="mf-icon-btn"
                      aria-label={`Copy share link for "${p.name}"`}
                      title={`Copy share link for "${p.name}"`}
                      onClick={async () => {
                        const shareLink = `${window.location.origin}${window.location.pathname}?page=match-finder&profileUrl=${encodeURIComponent(p.sourceUrl!)}`;
                        try {
                          await navigator.clipboard.writeText(shareLink);
                          setStatus(`Copied share link for "${p.name}"!`);
                        } catch {
                          window.prompt(`Copy share link for "${p.name}":`, shareLink);
                          setStatus(`Share link ready for "${p.name}".`);
                        }
                        setError("");
                      }}
                    >
                      <Link2 size={15} aria-hidden="true" />
                    </button>
                  )}
                  {p.sourceUrl && onImportFromUrl && (
                    <button
                      type="button"
                      className="mf-icon-btn"
                      disabled={syncing}
                      aria-label={`Sync "${p.name}" from ${sourceProviderName}`}
                      title={`Refresh "${p.name}" from ${sourceProviderName}`}
                      onClick={async () => {
                        setSyncing(true);
                        setError("");
                        setStatus("");
                        try {
                          await onImportFromUrl(p.sourceUrl!, p.id);
                          setStatus(`Synced "${p.name}" from ${sourceProviderName}.`);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Failed to sync profile.");
                        } finally {
                          setSyncing(false);
                        }
                      }}
                    >
                      <RefreshCw size={15} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    className="mf-icon-btn"
                    aria-label={`Move ${p.name} up`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    title="Move up (Sort)"
                  >
                    <ChevronUp size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="mf-icon-btn"
                    aria-label={`Move ${p.name} down`}
                    disabled={index === profiles.length - 1}
                    onClick={() => move(index, 1)}
                    title="Move down (Sort)"
                  >
                    <ChevronDown size={16} aria-hidden="true" />
                  </button>
                  {onCopyToTopic && copyTargetTopics && copyTargetTopics.length > 0 && !isCopying && (
                    <button
                      type="button"
                      className="mf-icon-btn"
                      aria-label={`Copy "${p.name}" to another topic`}
                      title={`Copy "${p.name}" to another topic`}
                      onClick={() => {
                        setCopyingProfileId(p.id);
                        setCopyTargetTopicId(copyTargetTopics[0]?.id ?? "");
                        setError("");
                      }}
                    >
                      <Copy size={15} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    className="mf-icon-btn"
                    title={`Export "${p.name}" profile as JSON`}
                    aria-label={`Export ${p.name}`}
                    onClick={() => handleExport(p)}
                  >
                    <Download size={15} aria-hidden="true" />
                  </button>
                  {!isPresetTopic && (
                    <button
                      type="button"
                      className="mf-icon-btn"
                      title={`Edit "${p.name}"`}
                      aria-label={`Edit ${p.name}`}
                      onClick={() => {
                        setEditingId(p.id);
                        setName(p.name);
                        setEditAuthor(p.author ?? "");
                        setEditDescription(p.description ?? "");
                        setError("");
                        setStatus("");
                      }}
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                  )}
                  {!isPresetTopic && (
                    <button
                      type="button"
                      className="mf-icon-btn mf-btn-delete"
                      disabled={isProtected || profiles.length === 1}
                      title={
                        isProtected
                          ? "Preset/built-in profile cannot be deleted"
                          : `Delete "${p.name}"`
                      }
                      aria-label={`Delete ${p.name}`}
                      onClick={() => {
                        if (isProtected) return;
                        if (
                          window.confirm(
                            `Delete profile "${p.name}"? Its saved conditions will be permanently removed.`,
                          )
                        ) {
                          onDelete(p.id);
                          if (editingId === p.id) reset();
                        }
                      }}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  )}
                </div>
                {isCopying && copyTargetTopics && copyTargetTopics.length > 0 && (
                  <div className="finder-profile-copy-inline">
                    <span className="finder-profile-copy-label">Copy to topic:</span>
                    <select
                      aria-label={`Target topic for copying "${p.name}"`}
                      value={copyTargetTopicId}
                      onChange={(e) => setCopyTargetTopicId(e.target.value)}
                    >
                      {copyTargetTopics.map((t) => (
                        <option key={t.id} value={t.id}>{t.label}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="finder-profile-copy-save"
                      onClick={() => {
                        const targetId = copyTargetTopicId || copyTargetTopics[0]?.id;
                        if (!targetId || !onCopyToTopic) return;
                        onCopyToTopic(p, targetId);
                        const targetLabel = copyTargetTopics.find((t) => t.id === targetId)?.label ?? targetId;
                        setStatus(`Copied "${p.name}" to "${targetLabel}".`);
                        setCopyingProfileId(null);
                      }}
                    >
                      Save Copy
                    </button>
                    <button
                      type="button"
                      className="finder-profile-copy-cancel"
                      onClick={() => setCopyingProfileId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="finder-condition-footer">
        <button type="button" className="finder-done-btn" onClick={handleClose}>
          Done
        </button>
      </div>
    </dialog>
  );
}
