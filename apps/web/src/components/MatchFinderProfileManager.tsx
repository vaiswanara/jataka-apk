import { useState, useRef, useEffect, type ChangeEvent, type FormEvent } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Pencil,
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
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string>();
  const [copyFromId, setCopyFromId] = useState<string>(activeProfileId || profiles[0]?.id || "default");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");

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
    setEditingId(undefined);
    setCopyFromId(activeProfileId || profiles[0]?.id || "default");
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
        onUpdate(
          profiles.map((p) => (p.id === editingId ? { ...p, name: trimmed } : p)),
        );
        setStatus(`Profile renamed to "${trimmed}".`);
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

        {/* Top Action Bar (Import / Export Code) */}
        <div className="finder-profile-top-actions">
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
          <button
            type="button"
            className="finder-profile-import-btn"
            onClick={copyProfileShareCode}
            title="Copy active profile share code to clipboard"
          >
            <Copy size={14} aria-hidden="true" /> Copy Code
          </button>
          <button
            type="button"
            className="finder-profile-import-btn"
            onClick={() => {
              setPasteOpen((prev) => !prev);
              setError("");
              setStatus("");
            }}
            title="Paste JSON from NotebookLM / AI to validate, import, or download"
          >
            <Download size={14} aria-hidden="true" /> Import Code
          </button>
        </div>

        {pasteOpen && (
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

            return (
              <li key={p.id}>
                <div className="mf-profile-item-info">
                  <div className="mf-profile-item-header">
                    <strong className="mf-profile-name">{p.name}</strong>
                    {isActive && (
                      <span className="finder-active-badge">Active</span>
                    )}
                    {isDefault && (
                      <span className="mf-default-badge">Default</span>
                    )}
                  </div>
                  {p.description && (
                    <span className="mf-profile-desc">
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
                  <button
                    type="button"
                    className="mf-icon-btn"
                    title={`Export "${p.name}" profile as JSON`}
                    aria-label={`Export ${p.name}`}
                    onClick={() => handleExport(p)}
                  >
                    <Download size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="mf-icon-btn"
                    title={`Edit name of "${p.name}"`}
                    aria-label={`Edit ${p.name}`}
                    onClick={() => {
                      setEditingId(p.id);
                      setName(p.name);
                      setError("");
                      setStatus("");
                    }}
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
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
                </div>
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
