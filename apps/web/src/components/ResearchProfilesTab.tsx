import { useEffect, useMemo, useState } from "react";
import { Copy, Download, ExternalLink, Link2, RefreshCw, Trash2 } from "lucide-react";
import { downloadProfileJsonFile, parseProfileImportText } from "../lib/profileImportParser";
import {
  readAnalyzerCustomRules,
  readAnalyzerOverrides,
  readAnalyzerProfiles,
  readAnalyzerTopics,
  removeAnalyzerProfileOverrides,
  saveAnalyzerOverrides,
  writeAnalyzerActiveProfileId,
  writeAnalyzerActiveTopicId,
  writeAnalyzerProfiles,
} from "../lib/jatakaAnalyzer";
import {
  readMatchProfiles,
  readMatchTopics,
  writeActiveMatchProfileId,
  writeActiveMatchTopicId,
  writeMatchProfiles,
  type MatchProfile,
} from "../lib/matchConditions";
import {
  importJatakaProfileFromUrl,
  importMatchProfileFromUrl,
  importMuhurthaProfileFromUrl,
  importUniversalProfileFromData,
  importUniversalProfileFromUrl,
  REMOTE_PRESETS_UPDATED_EVENT,
  syncAllGithubProfiles,
  syncAllMatchProfiles,
  syncAllMuhurthaProfiles,
} from "../lib/remotePresets";
import type { SunriseEvent } from "../lib/sunriseEventRules";
import { readVisibleFinderEvents } from "../lib/sunriseEventRules";
import {
  readDefaultFinderOverrides,
  readEventProfiles,
  removeFinderProfileOverrides,
  saveFinderOverrides,
  writeActiveProfileId,
  writeEventProfiles,
  type FinderProfile,
} from "../lib/sunriseFinderConditions";
import { createSingleProfileBackup, downloadJsonFile } from "../lib/sunriseSavedSearches";
import type { AppPageId } from "./Sidebar";

type ModuleKey = "jataka-analyzer" | "muhurtha-finder" | "match-finder";

interface ResearchProfileItem {
  key: string;
  module: ModuleKey;
  moduleLabel: string;
  topicId: string;
  topicLabel: string;
  profileId: string;
  label: string;
  author?: string;
  description?: string;
  updatedAt?: string;
  sourceUrl?: string;
  sourceKind?: "github" | "gdrive" | "shared";
  isDefault: boolean;
  isPreset: boolean;
  rawFinderProfile?: FinderProfile;
  rawMatchProfile?: MatchProfile;
}

type Props = {
  onNavigatePage: (pageId: AppPageId) => void;
};

const MODULE_LABELS: Record<ModuleKey, string> = {
  "jataka-analyzer": "Jataka Analyzer",
  "muhurtha-finder": "Muhurtha Finder",
  "match-finder": "Match Finder",
};

function collectAllResearchProfiles(): ResearchProfileItem[] {
  const items: ResearchProfileItem[] = [];

  for (const topic of readAnalyzerTopics()) {
    for (const p of readAnalyzerProfiles(topic.id)) {
      items.push({
        key: `jataka:${topic.id}:${p.id}`,
        module: "jataka-analyzer",
        moduleLabel: MODULE_LABELS["jataka-analyzer"],
        topicId: topic.id,
        topicLabel: topic.label,
        profileId: p.id,
        label: p.label,
        author: p.author,
        description: p.description,
        updatedAt: p.updatedAt,
        sourceUrl: p.sourceUrl,
        sourceKind: p.sourceKind,
        isDefault: p.id === "default" || Boolean(p.isBuiltIn),
        isPreset: topic.id === "preset",
        rawFinderProfile: p,
      });
    }
  }

  for (const ev of readVisibleFinderEvents()) {
    for (const p of readEventProfiles(ev.id)) {
      items.push({
        key: `muhurtha:${ev.id}:${p.id}`,
        module: "muhurtha-finder",
        moduleLabel: MODULE_LABELS["muhurtha-finder"],
        topicId: ev.id,
        topicLabel: ev.label,
        profileId: p.id,
        label: p.label,
        author: p.author,
        description: p.description,
        updatedAt: p.updatedAt,
        sourceUrl: p.sourceUrl,
        sourceKind: p.sourceKind,
        isDefault: p.id === "default" || Boolean(p.isBuiltIn),
        isPreset: ev.id === "preset",
        rawFinderProfile: p,
      });
    }
  }

  for (const topic of readMatchTopics()) {
    for (const p of readMatchProfiles(topic.id)) {
      items.push({
        key: `match:${topic.id}:${p.id}`,
        module: "match-finder",
        moduleLabel: MODULE_LABELS["match-finder"],
        topicId: topic.id,
        topicLabel: topic.label,
        profileId: p.id,
        label: p.name,
        author: p.author,
        description: p.description,
        updatedAt: p.updatedAt,
        sourceUrl: p.sourceUrl,
        sourceKind: p.sourceKind,
        isDefault: p.id === "default" || p.id === "standard-chintamani" || Boolean(p.isBuiltIn),
        isPreset: topic.id === "preset",
        rawMatchProfile: p,
      });
    }
  }

  return items;
}

export default function ResearchProfilesTab({ onNavigatePage }: Props) {
  const [items, setItems] = useState<ResearchProfileItem[]>(collectAllResearchProfiles);
  const [moduleFilter, setModuleFilter] = useState<ModuleKey>("jataka-analyzer");
  const [searchQuery, setSearchQuery] = useState("");
  const [urlOpen, setUrlOpen] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [importTargetTopic, setImportTargetTopic] = useState("general");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [copyingKey, setCopyingKey] = useState<string | null>(null);
  const [copyTargetId, setCopyTargetId] = useState("");

  function refresh() {
    setItems(collectAllResearchProfiles());
  }

  useEffect(() => {
    const onRefresh = () => refresh();
    window.addEventListener(REMOTE_PRESETS_UPDATED_EVENT, onRefresh);
    window.addEventListener("ejataka-match-profiles-changed", onRefresh);
    window.addEventListener("storage", onRefresh);
    return () => {
      window.removeEventListener(REMOTE_PRESETS_UPDATED_EVENT, onRefresh);
      window.removeEventListener("ejataka-match-profiles-changed", onRefresh);
      window.removeEventListener("storage", onRefresh);
    };
  }, []);

  const counts = useMemo(() => {
    let jataka = 0;
    let muhurtha = 0;
    let match = 0;
    for (const item of items) {
      if (item.module === "jataka-analyzer") jataka += 1;
      else if (item.module === "muhurtha-finder") muhurtha += 1;
      else match += 1;
    }
    return { total: items.length, jataka, muhurtha, match };
  }, [items]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (item.module !== moduleFilter) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q)
        || item.topicLabel.toLowerCase().includes(q)
        || item.moduleLabel.toLowerCase().includes(q)
        || (item.author?.toLowerCase().includes(q) ?? false)
        || (item.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, moduleFilter, searchQuery]);

  function getCopyTargetTopics(item: ResearchProfileItem): { id: string; label: string }[] {
    if (item.module === "jataka-analyzer") {
      return readAnalyzerTopics().filter((t) => t.id !== "preset" && t.id !== item.topicId);
    }
    if (item.module === "muhurtha-finder") {
      return readVisibleFinderEvents().filter((ev) => ev.id !== "preset" && ev.id !== item.topicId);
    }
    return readMatchTopics().filter((t) => t.id !== "preset" && t.id !== item.topicId);
  }

  function handleOpenInModule(item: ResearchProfileItem) {
    if (item.module === "jataka-analyzer") {
      writeAnalyzerActiveTopicId(item.topicId);
      writeAnalyzerActiveProfileId(item.topicId, item.profileId);
    } else if (item.module === "muhurtha-finder") {
      try { localStorage.setItem("ejataka-muhurtha-active-event", item.topicId); } catch {}
      writeActiveProfileId(item.topicId as SunriseEvent, item.profileId);
    } else {
      writeActiveMatchTopicId(item.topicId);
      writeActiveMatchProfileId(item.profileId, item.topicId);
    }
    onNavigatePage(item.module);
  }

  async function handleShare(item: ResearchProfileItem) {
    if (!item.sourceUrl) return;
    const shareLink = `${window.location.origin}${window.location.pathname}?page=${encodeURIComponent(item.module)}&profileUrl=${encodeURIComponent(item.sourceUrl)}`;
    try {
      await navigator.clipboard.writeText(shareLink);
      setStatus(`Copied share link for "${item.label}"!`);
    } catch {
      window.prompt(`Copy share link for "${item.label}":`, shareLink);
      setStatus(`Share link ready for "${item.label}".`);
    }
    setError("");
  }

  async function handleSyncOne(item: ResearchProfileItem) {
    if (!item.sourceUrl) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      if (item.module === "jataka-analyzer") {
        await importJatakaProfileFromUrl(item.sourceUrl, item.topicId, item.profileId);
      } else if (item.module === "muhurtha-finder") {
        await importMuhurthaProfileFromUrl(item.sourceUrl, item.topicId, item.profileId);
      } else {
        await importMatchProfileFromUrl(item.sourceUrl, item.topicId, item.profileId);
      }
      refresh();
      setStatus(`Synced "${item.label}" (${item.moduleLabel}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sync profile.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncAll() {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const eventIds = readVisibleFinderEvents().map((ev) => ev.id);
      const [jRes, mRes, mfRes] = await Promise.all([
        syncAllGithubProfiles(),
        syncAllMuhurthaProfiles(eventIds),
        syncAllMatchProfiles(),
      ]);
      const total = jRes.updatedCount + mRes.updatedCount + mfRes.updatedCount;
      refresh();
      setStatus(total > 0 ? `Synced ${total} linked profile(s) across all modules.` : "All linked profiles are up to date.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sync profiles.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUniversalImport() {
    if (!urlInput.trim() || busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const res = await importUniversalProfileFromUrl(urlInput.trim(), importTargetTopic);
      refresh();
      setUrlInput("");
      setUrlOpen(false);
      setStatus(`✓ Imported "${res.label}" into ${res.moduleLabel} (${res.topicId}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to import profile from URL.");
    } finally {
      setBusy(false);
    }
  }

  function handleCopyToTopic(item: ResearchProfileItem, targetTopicId: string) {
    if (item.module === "jataka-analyzer" && item.rawFinderProfile) {
      const conds = readAnalyzerOverrides(item.topicId, item.profileId);
      const targetList = readAnalyzerProfiles(targetTopicId);
      const nextLabel = targetList.some((p) => p.label.toLowerCase() === item.label.toLowerCase())
        ? `${item.label} (Copy)`
        : item.label;
      const newId = `profile-${Date.now()}`;
      saveAnalyzerOverrides(targetTopicId, conds, newId);
      writeAnalyzerProfiles(targetTopicId, [
        ...targetList,
        {
          id: newId,
          label: nextLabel,
          ...(item.author ? { author: item.author } : {}),
          ...(item.description ? { description: item.description } : {}),
        },
      ]);
    } else if (item.module === "muhurtha-finder" && item.rawFinderProfile) {
      const destEvent = targetTopicId as SunriseEvent;
      const conds = readDefaultFinderOverrides(item.topicId as SunriseEvent, item.profileId);
      const targetList = readEventProfiles(destEvent);
      const nextLabel = targetList.some((p) => p.label.toLowerCase() === item.label.toLowerCase())
        ? `${item.label} (Copy)`
        : item.label;
      const newId = `profile-${Date.now()}`;
      saveFinderOverrides(destEvent, conds, newId);
      writeEventProfiles(destEvent, [
        ...targetList,
        {
          id: newId,
          label: nextLabel,
          ...(item.author ? { author: item.author } : {}),
          ...(item.description ? { description: item.description } : {}),
        },
      ]);
    } else if (item.module === "match-finder" && item.rawMatchProfile) {
      const targetList = readMatchProfiles(targetTopicId);
      const nextName = targetList.some((p) => p.name.toLowerCase() === item.label.toLowerCase())
        ? `${item.label} (Copy)`
        : item.label;
      const copied: MatchProfile = {
        ...JSON.parse(JSON.stringify(item.rawMatchProfile)),
        id: `custom-profile-${Date.now()}`,
        name: nextName,
        isBuiltIn: false,
        sourceUrl: undefined,
        sourceKind: undefined,
      };
      writeMatchProfiles([...targetList, copied], targetTopicId);
    }
    refresh();
    setCopyingKey(null);
    setStatus(`Copied "${item.label}" to "${targetTopicId}".`);
  }

  function buildProfileBackupPayload(item: ResearchProfileItem): unknown {
    if (item.module === "jataka-analyzer" && item.rawFinderProfile) {
      const conds = readAnalyzerOverrides(item.topicId, item.profileId);
      const selectedIds = new Set(conds.customRuleIds ?? []);
      const includedRules = readAnalyzerCustomRules().filter(
        (r) => selectedIds.has(r.id) || r.events.length === 0 || r.events.includes(item.topicId as SunriseEvent),
      );
      return {
        type: "jataka-analyzer-single-profile",
        version: 1,
        topicId: item.topicId,
        topicLabel: item.topicLabel,
        profile: item.rawFinderProfile,
        conditions: conds,
        customRules: includedRules,
      };
    }
    if (item.module === "muhurtha-finder" && item.rawFinderProfile) {
      return createSingleProfileBackup(item.topicId as SunriseEvent, item.rawFinderProfile, item.topicLabel);
    }
    if (item.module === "match-finder" && item.rawMatchProfile) {
      return {
        type: "match-finder-profile",
        version: 1,
        exportedAt: new Date().toISOString(),
        profile: item.rawMatchProfile,
      };
    }
    return null;
  }

  async function handleCopyProfileCode(item: ResearchProfileItem) {
    try {
      const backup = buildProfileBackupPayload(item);
      if (!backup) return;
      const code = btoa(unescape(encodeURIComponent(JSON.stringify(backup))));
      try {
        await navigator.clipboard.writeText(code);
        setStatus(`Copied profile code for "${item.label}"!`);
      } catch {
        window.prompt(`Copy profile code for "${item.label}":`, code);
        setStatus(`Profile code ready for "${item.label}".`);
      }
      setError("");
    } catch {
      setError("Failed to generate profile code.");
      setStatus("");
    }
  }

  function handleImportProfileCode() {
    if (!pasteText.trim()) return;
    try {
      const json = parseProfileImportText(pasteText);
      const res = importUniversalProfileFromData(json, importTargetTopic);
      refresh();
      setPasteOpen(false);
      setPasteText("");
      setError("");
      setStatus(`✓ Imported "${res.label}" into ${res.moduleLabel} (${res.topicId}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid or corrupt Profile Code.");
      setStatus("");
    }
  }

  function handleDownloadValidatedCode() {
    if (!pasteText.trim()) return;
    try {
      const json = parseProfileImportText(pasteText) as Record<string, unknown>;
      const prof = (json.profile && typeof json.profile === "object" ? json.profile : json) as Record<string, unknown>;
      const name = (typeof prof.label === "string" && prof.label.trim())
        || (typeof prof.name === "string" && prof.name.trim())
        || "profile";
      downloadProfileJsonFile(json, name);
      setStatus(`Validated & downloaded "${name}.json"!`);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid JSON — please check the pasted text.");
      setStatus("");
    }
  }

  function handleExport(item: ResearchProfileItem) {
    const safeLabel = item.label.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    const backup = buildProfileBackupPayload(item);
    if (!backup) return;
    const prefix = item.module === "jataka-analyzer"
      ? "ejataka-analyzer"
      : item.module === "muhurtha-finder"
        ? "ejataka-muhurtha"
        : "ejataka-match";
    downloadJsonFile(`${prefix}-${safeLabel}.json`, backup);
    setStatus(`Exported "${item.label}".`);
  }

  function handleDelete(item: ResearchProfileItem) {
    if (item.isPreset || item.isDefault) return;
    if (!window.confirm(`Delete "${item.label}" from ${item.moduleLabel} (${item.topicLabel})?`)) return;

    if (item.module === "jataka-analyzer") {
      removeAnalyzerProfileOverrides(item.topicId, item.profileId);
      const next = readAnalyzerProfiles(item.topicId).filter((p) => p.id !== item.profileId);
      writeAnalyzerProfiles(item.topicId, next);
    } else if (item.module === "muhurtha-finder") {
      removeFinderProfileOverrides(item.topicId as SunriseEvent, item.profileId);
      const next = readEventProfiles(item.topicId as SunriseEvent).filter((p) => p.id !== item.profileId);
      writeEventProfiles(item.topicId as SunriseEvent, next);
    } else {
      const next = readMatchProfiles(item.topicId).filter((p) => p.id !== item.profileId);
      writeMatchProfiles(next, item.topicId);
    }
    refresh();
    setStatus(`Deleted "${item.label}".`);
  }

  return (
    <div className="rp-container">
      <div className="profiles-stats-bar">
        <button
          type="button"
          className={`profiles-stat-chip rp-filter-chip ${moduleFilter === "jataka-analyzer" ? "active" : ""}`}
          onClick={() => setModuleFilter("jataka-analyzer")}
        >
          <span>🔭 Jataka Analyzer:</span>
          <strong>{counts.jataka}</strong>
        </button>
        <button
          type="button"
          className={`profiles-stat-chip rp-filter-chip ${moduleFilter === "muhurtha-finder" ? "active" : ""}`}
          onClick={() => setModuleFilter("muhurtha-finder")}
        >
          <span>🌅 Muhurtha Finder:</span>
          <strong>{counts.muhurtha}</strong>
        </button>
        <button
          type="button"
          className={`profiles-stat-chip rp-filter-chip ${moduleFilter === "match-finder" ? "active" : ""}`}
          onClick={() => setModuleFilter("match-finder")}
        >
          <span>💍 Match Finder:</span>
          <strong>{counts.match}</strong>
        </button>
      </div>

      <section className="profiles-toolbar-card" aria-label="Research profile controls">
        <div className="profiles-search-row">
          <div className="profiles-search-input-wrap">
            <span className="profiles-search-icon" aria-hidden="true">🔍</span>
            <input
              type="text"
              className="profiles-search-input"
              placeholder="Search profiles by name, topic, author, or notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search research profiles"
            />
          </div>

          <div className="profiles-action-buttons">
            <button
              type="button"
              className="btn-add-profile"
              onClick={() => {
                setUrlOpen((prev) => !prev);
                setPasteOpen(false);
                setError("");
                setStatus("");
              }}
            >
              <span>🔗</span>
              <span>Import URL (GitHub / GDrive)</span>
            </button>
            <button
              type="button"
              className="btn-profile-secondary"
              onClick={() => {
                setPasteOpen((prev) => !prev);
                setUrlOpen(false);
                setError("");
                setStatus("");
              }}
              title="Import a profile from pasted Share Code or JSON"
            >
              <span>📥</span>
              <span>Import Profile Code</span>
            </button>
            <button
              type="button"
              className="btn-profile-secondary"
              disabled={busy}
              onClick={handleSyncAll}
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>{busy ? "Syncing..." : "Sync All"}</span>
            </button>
          </div>
        </div>

        {urlOpen && (
          <div className="rp-url-box">
            <div className="rp-url-inputs">
              <label className="rp-url-field">
                <span>GitHub Raw or Google Drive URL (auto-detects Jataka / Muhurtha / Match)</span>
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://drive.google.com/file/d/... or https://raw.githubusercontent.com/..."
                />
              </label>
              <label className="rp-topic-field">
                <span>Target Topic</span>
                <select value={importTargetTopic} onChange={(e) => setImportTargetTopic(e.target.value)}>
                  <option value="general">General</option>
                </select>
              </label>
            </div>
            <p className="finder-profile-url-tip">
              Google Drive tip: Upload your <code>.json</code> → Share → <strong>Anyone with the link</strong> → paste URL here. The app automatically detects whether it belongs to Jataka Analyzer, Muhurtha Finder, or Match Finder.
            </p>
            <div className="rp-url-actions">
              <button
                type="button"
                className="ja-shared-import-btn-primary"
                disabled={!urlInput.trim() || busy}
                onClick={handleUniversalImport}
              >
                {busy ? "Importing..." : "Import & Link"}
              </button>
              <button
                type="button"
                className="ja-shared-import-btn-secondary"
                onClick={() => { setUrlOpen(false); setUrlInput(""); }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {pasteOpen && (
          <div className="rp-url-box">
            <div className="rp-url-inputs">
              <label className="rp-url-field">
                <span>Paste Profile JSON or Share Code (auto-detects Jataka / Muhurtha / Match)</span>
                <textarea
                  rows={5}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="Paste share code or profile JSON here..."
                  style={{ width: "100%", fontFamily: "monospace", fontSize: "0.85rem", padding: "0.5rem", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                />
              </label>
              <label className="rp-topic-field">
                <span>Target Topic</span>
                <select value={importTargetTopic} onChange={(e) => setImportTargetTopic(e.target.value)}>
                  <option value="general">General</option>
                </select>
              </label>
            </div>
            <div className="rp-url-actions">
              <button
                type="button"
                className="ja-shared-import-btn-primary"
                disabled={!pasteText.trim()}
                onClick={handleImportProfileCode}
              >
                Import Pasted Code
              </button>
              <button
                type="button"
                className="ja-shared-import-btn-secondary"
                disabled={!pasteText.trim()}
                onClick={handleDownloadValidatedCode}
              >
                ⬇ Validate &amp; Download .json
              </button>
              <button
                type="button"
                className="ja-shared-import-btn-secondary"
                onClick={() => { setPasteOpen(false); setPasteText(""); }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {status && <p role="status" className="finder-success" style={{ marginTop: "0.75rem" }}>{status}</p>}
        {error && <p role="alert" className="finder-error" style={{ marginTop: "0.75rem" }}>{error}</p>}
      </section>

      <div className="rp-list">
        {filtered.length === 0 ? (
          <div className="profiles-empty-state">
            <p>No research profiles match your search or filter.</p>
          </div>
        ) : (
          filtered.map((item) => {
            const isDriveSource = item.sourceKind === "gdrive" || Boolean(item.sourceUrl && /drive\.google\.com/i.test(item.sourceUrl));
            const sourceBadgeLabel = isDriveSource ? "GDrive" : item.sourceKind === "shared" ? "Shared" : "GitHub";
            const metaParts = [item.author ? `By ${item.author}` : "", item.updatedAt ? `Updated ${item.updatedAt}` : ""].filter(Boolean);
            const copyTargets = getCopyTargetTopics(item);
            const isCopying = copyingKey === item.key;

            return (
              <article key={item.key} className="rp-card">
                <div className="rp-card-main">
                  <div className="rp-card-header">
                    <div>
                      <div className="rp-card-badges">
                        <span className={`rp-module-badge rp-mod-${item.module}`}>{item.moduleLabel}</span>
                        <span className="rp-topic-badge">{item.topicLabel}</span>
                        {item.isPreset && <span className="rp-preset-badge">Admin Preset</span>}
                        {item.sourceUrl && <span className="finder-github-badge">{sourceBadgeLabel}</span>}
                        {item.isDefault && <span className="mf-default-badge">Default</span>}
                      </div>
                      <h3 className="rp-card-title">{item.label}</h3>
                      {(metaParts.length > 0 || item.description) && (
                        <p className="rp-card-meta">
                          {metaParts.length > 0 && <span>{metaParts.join(" · ")}</span>}
                          {metaParts.length > 0 && item.description && <span> — </span>}
                          {item.description}
                        </p>
                      )}
                    </div>
                    <div className="rp-card-actions">
                      <button
                        type="button"
                        className="rp-btn rp-btn-open"
                        onClick={() => handleOpenInModule(item)}
                        title={`Open in ${item.moduleLabel}`}
                      >
                        <ExternalLink size={14} aria-hidden="true" /> Open
                      </button>
                      {item.sourceUrl && (
                        <button
                          type="button"
                          className="rp-btn"
                          onClick={() => handleShare(item)}
                          title="Copy share link"
                        >
                          <Link2 size={14} aria-hidden="true" /> Share
                        </button>
                      )}
                      {item.sourceUrl && (
                        <button
                          type="button"
                          className="rp-btn"
                          disabled={busy}
                          onClick={() => handleSyncOne(item)}
                          title="Sync latest from URL"
                        >
                          <RefreshCw size={14} aria-hidden="true" /> Sync
                        </button>
                      )}
                      {copyTargets.length > 0 && !isCopying && (
                        <button
                          type="button"
                          className="rp-btn"
                          onClick={() => {
                            setCopyingKey(item.key);
                            setCopyTargetId(copyTargets[0]?.id ?? "");
                          }}
                          title="Copy to another topic"
                        >
                          <Copy size={14} aria-hidden="true" /> Copy to
                        </button>
                      )}
                      <button
                        type="button"
                        className="rp-btn"
                        onClick={() => handleCopyProfileCode(item)}
                        title="Copy share code to clipboard"
                      >
                        <Copy size={14} aria-hidden="true" /> Copy Code
                      </button>
                      <button
                        type="button"
                        className="rp-btn"
                        onClick={() => handleExport(item)}
                        title="Export JSON"
                      >
                        <Download size={14} aria-hidden="true" /> Export
                      </button>
                      {!item.isPreset && !item.isDefault && (
                        <button
                          type="button"
                          className="rp-btn rp-btn-danger"
                          onClick={() => handleDelete(item)}
                          title="Delete profile"
                        >
                          <Trash2 size={14} aria-hidden="true" /> Delete
                        </button>
                      )}
                    </div>
                  </div>
                  {isCopying && copyTargets.length > 0 && (
                    <div className="finder-profile-copy-inline">
                      <span className="finder-profile-copy-label">Copy to topic:</span>
                      <select value={copyTargetId} onChange={(e) => setCopyTargetId(e.target.value)}>
                        {copyTargets.map((t) => (
                          <option key={t.id} value={t.id}>{t.label}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="finder-profile-copy-save"
                        onClick={() => handleCopyToTopic(item, copyTargetId || copyTargets[0].id)}
                      >
                        Save Copy
                      </button>
                      <button
                        type="button"
                        className="finder-profile-copy-cancel"
                        onClick={() => setCopyingKey(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
