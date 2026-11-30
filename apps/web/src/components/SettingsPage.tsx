import { useRef, useState, useEffect, useMemo } from "react";
import { getAllCities } from "../engine/cities";
import { AYANAMSHAS, type AyanamshaMode } from "../engine/panchangam";
import { MUHURTHA_CONDITIONS, PANCHANGA_OPTIONS, DEFAULT_SETTINGS, LANDING_PAGE_OPTIONS, saveAppSettings, type AppSettings, type MuhurthaConditionKey, type PanchangaPreferences, type LandingPageId } from "../lib/settings";
import { downloadEclipseCatalog, parseEclipseCatalog, type EclipseEvent } from "../lib/eclipseCatalog";
import { importBirthProfilesJson, readBirthProfiles } from "../lib/profiles";
import { BUILD_INFO } from "../lib/buildInfo";
import { logger, type UserLogEntry } from "../lib/logger";
import {
  createFinderDataBackup,
  createFinderSettingsBackup,
  restoreFinderDataBackup,
  restoreFinderSettingsBackup,
} from "../lib/sunriseSavedSearches";
import {
  createJatakaAnalyzerBackup,
  resetJatakaAnalyzerSettings,
  restoreJatakaAnalyzerBackup,
} from "../lib/jatakaAnalyzer";
import {
  applyMasterBackupPayload,
  buildMasterBackupPayload,
  buildMatchFinderFullBackup,
  restoreMatchFinderFullBackup,
} from "../lib/masterBackup";
import {
  CLOUD_SYNC_CHANGE_EVENT,
  connectAndSyncGoogleDrive,
  disconnectGoogleDrive,
  getCloudSyncStatus,
  setAutoSyncEnabled,
  setGoogleClientId,
  syncWithGoogleDrive,
  type CloudSyncStatus,
} from "../lib/googleDriveSync";
import {
  getActiveBroadcastFeedUrl,
  getActiveLessonsFeedUrl,
  setCustomBroadcastFeedUrl,
  setCustomLessonsFeedUrl,
  resetFeedUrlsToDefaults,
  setUseLocalFiles,
} from "../lib/config";
import {
  writeActiveMatchProfileId,
  writeMatchProfiles,
  BUILTIN_MATCH_PROFILES,
} from "../lib/matchConditions";
import "../styles/backup.css";

interface SettingsPageProps {
  settings: AppSettings;
  eclipseEvents: EclipseEvent[];
  onEclipseEventsChange: (events: EclipseEvent[]) => void;
  onChange: (settings: AppSettings) => void;
  onBack: () => void;
}

const categories: { key: keyof PanchangaPreferences; title: string }[] = [
  { key: "masa", title: "Maasa" },
  { key: "tithi", title: "Tithi" },
  { key: "vara", title: "Vaara" },
  { key: "nakshatra", title: "Nakshatra" },
  { key: "yoga", title: "Yoga" },
  { key: "karana", title: "Karana" },
];

export default function SettingsPage({ settings, eclipseEvents, onEclipseEventsChange, onChange, onBack }: SettingsPageProps) {
  const [activeTab, setActiveTab] = useState<"general" | "panchanga" | "muhurtha" | "backup" | "logs">("general");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [eclipseForm, setEclipseForm] = useState({ dateTimeIst: "", type: "solar" as "solar" | "lunar", nakshatra: "", visibleCityKeys: [] as string[], enabled: true });
  const [catalogError, setCatalogError] = useState("");
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const eclipseFileRef = useRef<HTMLInputElement>(null);
  const profileInputRef = useRef<HTMLInputElement>(null);
  const tablesInputRef = useRef<HTMLInputElement>(null);
  const finderInputRef = useRef<HTMLInputElement>(null);
  const finderDataInputRef = useRef<HTMLInputElement>(null);
  const finderSettingsInputRef = useRef<HTMLInputElement>(null);
  const notesInputRef = useRef<HTMLInputElement>(null);
  const settingsInputRef = useRef<HTMLInputElement>(null);
  const epataInputRef = useRef<HTMLInputElement>(null);
  const matchProfilesInputRef = useRef<HTMLInputElement>(null);
  const jatakaAnalyzerInputRef = useRef<HTMLInputElement>(null);
  const matrimonyBookInputRef = useRef<HTMLInputElement>(null);
  const masterInputRef = useRef<HTMLInputElement>(null);

  // Collapsible Source Feed URLs (in Backup tab)
  const [isSourceConfigOpen, setIsSourceConfigOpen] = useState(false);
  const [broadcastFeedInput, setBroadcastFeedInput] = useState(() => getActiveBroadcastFeedUrl());

  // Cloud Sync (Google Drive appDataFolder) state
  const [cloudSync, setCloudSync] = useState<CloudSyncStatus>(() => getCloudSyncStatus());
  const [clientIdInput, setClientIdInput] = useState(() => getCloudSyncStatus().clientId);
  const [isClientConfigOpen, setIsClientConfigOpen] = useState(false);

  useEffect(() => {
    const refresh = () => setCloudSync(getCloudSyncStatus());
    window.addEventListener(CLOUD_SYNC_CHANGE_EVENT, refresh);
    window.addEventListener("ejataka-profiles-changed", refresh);
    return () => {
      window.removeEventListener(CLOUD_SYNC_CHANGE_EVENT, refresh);
      window.removeEventListener("ejataka-profiles-changed", refresh);
    };
  }, []);
  const [lessonsFeedInput, setLessonsFeedInput] = useState(() => getActiveLessonsFeedUrl());

  const handleSaveFeedSources = () => {
    setCustomBroadcastFeedUrl(broadcastFeedInput);
    setCustomLessonsFeedUrl(lessonsFeedInput);
    showStatus("✓ Feed source URLs updated successfully!", "success");
  };

  const handleUseLocalFeeds = () => {
    setUseLocalFiles();
    setBroadcastFeedInput("./broadcast.json");
    setLessonsFeedInput("./lessons.json");
    showStatus("✓ Switched to local relative files (./broadcast.json & ./lessons.json).", "success");
  };

  const handleResetFeedSources = () => {
    resetFeedUrlsToDefaults();
    setBroadcastFeedInput(getActiveBroadcastFeedUrl());
    setLessonsFeedInput(getActiveLessonsFeedUrl());
    showStatus("✓ Reset feed sources to defaults.", "success");
  };

  // User Diagnostic & Activity Logs (Logs tab)
  const [userLogs, setUserLogs] = useState<UserLogEntry[]>(() => logger.getLogs());
  const [logFilter, setLogFilter] = useState<"all" | "activity" | "warn" | "error">("all");
  const [isLogsCopied, setIsLogsCopied] = useState(false);
  const [clearLogsConfirm, setClearLogsConfirm] = useState(false);

  useEffect(() => {
    if (activeTab !== "logs") return;
    setUserLogs(logger.getLogs());
    const unsubscribe = logger.subscribe(() => {
      setUserLogs(logger.getLogs());
    });
    return unsubscribe;
  }, [activeTab]);

  const logStats = useMemo(() => {
    let activities = 0;
    let warnings = 0;
    let errors = 0;
    userLogs.forEach((l) => {
      if (l.level === "activity" || l.level === "info") activities++;
      else if (l.level === "warn") warnings++;
      else if (l.level === "error") errors++;
    });
    return { total: userLogs.length, activities, warnings, errors };
  }, [userLogs]);

  const filteredLogs = useMemo(() => {
    if (logFilter === "all") return userLogs;
    if (logFilter === "activity") return userLogs.filter((l) => l.level === "activity" || l.level === "info");
    return userLogs.filter((l) => l.level === logFilter);
  }, [userLogs, logFilter]);

  const handleDownloadLogs = () => {
    try {
      logger.downloadLogsFile();
      showStatus("✓ Log file (.txt) downloaded successfully!", "success");
      logger.activity("Logs", "Downloaded user logs text file");
    } catch {
      showStatus("Failed to download log file.", "error");
    }
  };

  const handleCopyLogs = async () => {
    try {
      const ok = await logger.copyLogsToClipboard();
      if (ok) {
        setIsLogsCopied(true);
        showStatus("✓ Logs copied to clipboard!", "success");
        setTimeout(() => setIsLogsCopied(false), 2500);
      } else {
        showStatus("Failed to copy logs to clipboard.", "error");
      }
    } catch {
      showStatus("Failed to copy logs to clipboard.", "error");
    }
  };

  const handleClearLogs = () => {
    if (!clearLogsConfirm) {
      setClearLogsConfirm(true);
      setTimeout(() => setClearLogsConfirm(false), 3500);
      return;
    }
    logger.clearLogs();
    setUserLogs([]);
    setClearLogsConfirm(false);
    showStatus("✓ All logs cleared from local device storage.", "success");
  };

  const handleRefreshLogs = () => {
    setUserLogs(logger.getLogs());
    showStatus("✓ Refreshed logs view.", "success");
  };

  const showStatus = (text: string, type: "success" | "error" = "success") => {
    setStatusMessage({ text, type });
  };

  const getTodayDateStr = () => new Date().toISOString().slice(0, 10);

  const downloadJsonFile = (filename: string, content: unknown) => {
    const jsonStr = JSON.stringify(content, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  // 1. Saved Profiles Backup & Restore
  const exportProfiles = () => {
    try {
      const raw = localStorage.getItem("ejataka-birth-profiles") || "[]";
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : [];
      const backup = {
        app: "e-Jataka",
        version: "1.0",
        type: "ejataka-birth-profiles",
        exportedAt: new Date().toISOString(),
        profilesCount: list.length,
        profiles: list,
      };
      downloadJsonFile(`ejataka-saved-profiles-${getTodayDateStr()}.json`, backup);
      showStatus(`✓ Saved Profiles exported successfully (${list.length} profile${list.length === 1 ? "" : "s"}).`, "success");
    } catch {
      showStatus("Failed to export Saved Profiles.", "error");
    }
  };

  const importProfiles = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      const res = importBirthProfilesJson(text, "merge");
      if (!res.success) {
        throw new Error(res.error || "Invalid file format: No profiles list found.");
      }
      const total = readBirthProfiles().length;
      showStatus(`✓ Imported ${res.count} profile(s) successfully! Total profiles: ${total}.`, "success");
    } catch (err) {
      showStatus(err instanceof Error ? `Profiles restore failed: ${err.message}` : "Failed to restore profiles.", "error");
    }
  };

  // 2. Muhurtha Tables Backup & Restore
  const exportMuhurthaTables = () => {
    try {
      const raw = localStorage.getItem("ejataka-panchanga-tables") || "[]";
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : [];
      const backup = {
        app: "e-Jataka",
        version: "1.0",
        type: "ejataka-muhurtha-tables",
        exportedAt: new Date().toISOString(),
        tablesCount: list.length,
        tables: list,
      };
      downloadJsonFile(`ejataka-muhurtha-tables-${getTodayDateStr()}.json`, backup);
      showStatus(`✓ Muhurtha Tables exported successfully (${list.length} table${list.length === 1 ? "" : "s"}).`, "success");
    } catch {
      showStatus("Failed to export Muhurtha Tables.", "error");
    }
  };

  const importMuhurthaTables = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const incoming = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.tables)
          ? parsed.tables
          : Array.isArray(parsed?.data?.panchangaTables)
            ? (typeof parsed.data.panchangaTables === "string" ? JSON.parse(parsed.data.panchangaTables) : parsed.data.panchangaTables)
            : null;

      if (!incoming || !Array.isArray(incoming)) {
        throw new Error("Invalid file format: No Muhurtha tables found.");
      }

      const existingRaw = localStorage.getItem("ejataka-panchanga-tables") || "[]";
      let existing: Array<{ name?: string }> = [];
      try {
        existing = JSON.parse(existingRaw);
        if (!Array.isArray(existing)) existing = [];
      } catch {
        existing = [];
      }

      const map = new Map<string, unknown>();
      existing.forEach((t) => {
        if (t?.name) map.set(t.name, t);
      });
      incoming.forEach((t: { name?: string }) => {
        if (t?.name) map.set(t.name, t);
      });

      const merged = Array.from(map.values());
      localStorage.setItem("ejataka-panchanga-tables", JSON.stringify(merged));
      showStatus(`✓ Muhurtha Tables restored successfully! Total tables: ${merged.length}.`, "success");
    } catch (err) {
      showStatus(err instanceof Error ? `Muhurtha Tables restore failed: ${err.message}` : "Failed to restore tables.", "error");
    }
  };

  // 3. Global Notes Backup, Restore & Clear
  const exportGlobalNotes = () => {
    try {
      const raw = localStorage.getItem("ejataka-global-notes") || "[]";
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : [];
      const backup = {
        app: "e-Jataka",
        version: "1.0",
        type: "ejataka-global-notes",
        exportedAt: new Date().toISOString(),
        notesCount: list.length,
        notes: list,
      };
      downloadJsonFile(`ejataka-global-notes-${getTodayDateStr()}.json`, backup);
      showStatus(`✓ Global Notes exported successfully (${list.length} note${list.length === 1 ? "" : "s"}).`, "success");
    } catch {
      showStatus("Failed to export Global Notes.", "error");
    }
  };

  const importGlobalNotes = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const incoming = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.notes)
          ? parsed.notes
          : Array.isArray(parsed?.data?.globalNotes)
            ? (typeof parsed.data.globalNotes === "string" ? JSON.parse(parsed.data.globalNotes) : parsed.data.globalNotes)
            : null;

      if (!incoming || !Array.isArray(incoming)) {
        throw new Error("Invalid file format: No global notes found.");
      }

      const existingRaw = localStorage.getItem("ejataka-global-notes") || "[]";
      let existing: Array<{ date?: string; category?: string; note?: string }> = [];
      try {
        existing = JSON.parse(existingRaw);
        if (!Array.isArray(existing)) existing = [];
      } catch {
        existing = [];
      }

      const map = new Map<string, unknown>();
      existing.forEach((n) => {
        const k = `${n.date}_${n.category || "All"}_${n.note}`;
        map.set(k, n);
      });
      incoming.forEach((n: { date?: string; category?: string; note?: string }) => {
        const k = `${n.date}_${n.category || "All"}_${n.note}`;
        map.set(k, n);
      });

      const merged = Array.from(map.values());
      localStorage.setItem("ejataka-global-notes", JSON.stringify(merged));
      showStatus(`✓ Global Notes restored successfully! Total notes: ${merged.length}.`, "success");
    } catch (err) {
      showStatus(err instanceof Error ? `Global Notes restore failed: ${err.message}` : "Failed to restore notes.", "error");
    }
  };

  const clearGlobalNotes = () => {
    if (window.confirm("Are you sure you want to clear all Global Notes? This cannot be undone.")) {
      localStorage.setItem("ejataka-global-notes", "[]");
      showStatus("✓ All Global Notes have been cleared.", "success");
    }
  };

  // 4. App Settings Backup, Restore & Reset
  const exportAppSettingsBackup = () => {
    try {
      const backup = {
        app: "e-Jataka",
        version: "1.0",
        type: "ejataka-app-settings",
        exportedAt: new Date().toISOString(),
        settings,
      };
      downloadJsonFile(`ejataka-app-settings-${getTodayDateStr()}.json`, backup);
      showStatus("✓ App Settings exported successfully!", "success");
    } catch {
      showStatus("Failed to export App Settings.", "error");
    }
  };

  const importAppSettingsBackup = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const incoming = parsed?.settings || parsed?.data?.settings || parsed;
      const parsedSettings = typeof incoming === "string" ? JSON.parse(incoming) : incoming;

      if (!parsedSettings || typeof parsedSettings !== "object" || !parsedSettings.defaultCityKey) {
        throw new Error("Invalid settings file: Missing preferences or city data.");
      }

      saveAppSettings(parsedSettings as AppSettings);
      onChange(parsedSettings as AppSettings);
      showStatus("✓ App Settings restored successfully!", "success");
    } catch (err) {
      showStatus(err instanceof Error ? `Settings restore failed: ${err.message}` : "Failed to restore settings.", "error");
    }
  };

  const resetAppSettingsToDefaults = () => {
    if (window.confirm("Reset all settings to default factory values?")) {
      saveAppSettings(DEFAULT_SETTINGS);
      localStorage.removeItem("ejataka-sankalpa-lang");
      onChange(DEFAULT_SETTINGS);
      showStatus("✓ App Settings reset to defaults successfully.", "success");
    }
  };

  // 5. e-PATA Learning Data Backup, Restore & Clear
  const exportEpataBackup = () => {
    try {
      const progressRaw = localStorage.getItem("epata_progress");
      const bookmarksRaw = localStorage.getItem("epata_bookmarks");
      const lastPlaylist = localStorage.getItem("epata_last_playlist") || "";
      const lastLessonId = localStorage.getItem("epata_last_lesson_id") || "";

      const backup = {
        appName: "e-Jataka",
        version: "1.0",
        type: "epata-learning-data",
        exportedAt: new Date().toISOString(),
        data: {
          progress: progressRaw ? JSON.parse(progressRaw) : {},
          bookmarks: bookmarksRaw ? JSON.parse(bookmarksRaw) : {},
          lastPlaylist,
          lastLessonId,
        },
      };
      downloadJsonFile(`ejataka-epata-learning-${getTodayDateStr()}.json`, backup);
      showStatus("✓ e-PATA learning data exported successfully!", "success");
    } catch {
      showStatus("Failed to export e-PATA data.", "error");
    }
  };

  const importEpataBackup = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const incoming = parsed?.data || parsed;
      const progress = incoming.progress || incoming.epata_progress;
      const bookmarks = incoming.bookmarks || incoming.epata_bookmarks;
      const lastPlaylist = incoming.lastPlaylist || incoming.epata_last_playlist;
      const lastLessonId = incoming.lastLessonId || incoming.epata_last_lesson_id;

      if (!progress && !bookmarks && !lastPlaylist) {
        throw new Error("Invalid e-PATA backup file: No watch progress or bookmarks found.");
      }

      if (progress) {
        localStorage.setItem("epata_progress", typeof progress === "string" ? progress : JSON.stringify(progress));
      }
      if (bookmarks) {
        localStorage.setItem("epata_bookmarks", typeof bookmarks === "string" ? bookmarks : JSON.stringify(bookmarks));
      }
      if (lastPlaylist) {
        localStorage.setItem("epata_last_playlist", typeof lastPlaylist === "string" ? lastPlaylist : String(lastPlaylist));
      }
      if (lastLessonId) {
        localStorage.setItem("epata_last_lesson_id", typeof lastLessonId === "string" ? lastLessonId : String(lastLessonId));
      }

      showStatus("✓ e-PATA learning data restored successfully!", "success");
    } catch (err) {
      showStatus(err instanceof Error ? `e-PATA restore failed: ${err.message}` : "Failed to restore e-PATA data.", "error");
    }
  };

  const clearEpataProgress = () => {
    if (window.confirm("Are you sure you want to clear your e-PATA watch progress and bookmarks?")) {
      localStorage.removeItem("epata_progress");
      localStorage.removeItem("epata_bookmarks");
      localStorage.removeItem("epata_last_lesson_id");
      showStatus("✓ e-PATA learning progress cleared.", "success");
    }
  };

  // 5. Match Finder Profiles & Topics Backup & Restore
  const exportMatchProfilesBackup = () => {
    try {
      const backup = buildMatchFinderFullBackup();
      downloadJsonFile(`ejataka-match-profiles-${getTodayDateStr()}.json`, backup);
      showStatus(
        `✓ Match Finder Topics (${backup.topics.length}) & Profiles exported successfully!`,
        "success",
      );
    } catch {
      showStatus("Failed to export Match Profiles.", "error");
    }
  };

  const importMatchProfilesBackup = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const { added, updated, topicsCount } = restoreMatchFinderFullBackup(parsed);
      showStatus(
        `✓ Match Finder restored across ${topicsCount} topic(s)! (${added} added, ${updated} updated).`,
        "success",
      );
    } catch (err) {
      showStatus(err instanceof Error ? `Match Profiles restore failed: ${err.message}` : "Failed to restore match profiles.", "error");
    }
  };

  const resetMatchProfilesToDefaults = () => {
    if (window.confirm("Are you sure you want to reset Matchmaking Profiles and Rules to standard classical defaults?")) {
      writeMatchProfiles(BUILTIN_MATCH_PROFILES);
      writeActiveMatchProfileId("default");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("ejataka-match-profiles-changed"));
      }
      showStatus("✓ Match Profiles reset to default.", "success");
    }
  };

  // 6. Master Backup & Restore
  const exportMasterBackup = () => {
    try {
      const backup = buildMasterBackupPayload();
      downloadJsonFile(`ejataka-master-backup-${getTodayDateStr()}.json`, backup);
      showStatus("✓ Master backup exported successfully! All data saved.", "success");
    } catch {
      showStatus("Failed to export master backup.", "error");
    }
  };

  const importMasterBackup = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      applyMasterBackupPayload(parsed, {
        mode: "replace",
        onSettingsApplied: (raw) => {
          try {
            onChange(JSON.parse(raw));
          } catch { }
        },
        onEclipseEventsApplied: (raw) => {
          try {
            onEclipseEventsChange(JSON.parse(raw));
          } catch { }
        },
      });

      showStatus("✓ Master backup restored successfully! Reloading in 1s to apply changes...", "success");
      setTimeout(() => {
        window.location.reload();
      }, 1200);
    } catch (err) {
      showStatus(err instanceof Error ? `Master restore failed: ${err.message}` : "Failed to restore master backup.", "error");
    }
  };

  // 7. Google Drive Cloud Sync (Zero-Server Cross-Device Sync)
  const handleSaveClientId = () => {
    setGoogleClientId(clientIdInput);
    showStatus(
      clientIdInput.trim()
        ? "✓ Google OAuth Client ID saved locally."
        : "Google OAuth Client ID cleared.",
      "success"
    );
  };

  const handleConnectGoogleDrive = async () => {
    if (clientIdInput.trim() && clientIdInput.trim() !== cloudSync.clientId) {
      setGoogleClientId(clientIdInput);
    }
    const activeClientId = clientIdInput.trim() || cloudSync.clientId;
    if (!activeClientId) {
      setIsClientConfigOpen(true);
      showStatus("Please configure your Google OAuth Client ID (same as e-Jyotisha or VITE_GOOGLE_CLIENT_ID) to sign in.", "error");
      return;
    }
    const res = await connectAndSyncGoogleDrive();
    showStatus(res.ok ? `✓ ${res.message}` : res.message, res.ok ? "success" : "error");
  };

  const handleSyncNow = async () => {
    const res = await syncWithGoogleDrive({ interactive: true });
    showStatus(res.ok ? `✓ ${res.message}` : res.message, res.ok ? "success" : "error");
  };

  const handleDisconnectGoogleDrive = () => {
    disconnectGoogleDrive();
    showStatus("Disconnected from Google Drive Cloud Sync. Local data is untouched.", "success");
  };

  const toggleValue = (category: keyof PanchangaPreferences, value: number | string) => {
    const current = settings.panchanga[category] as (number | string)[];
    const updated = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];
    onChange({
      ...settings,
      panchanga: { ...settings.panchanga, [category]: updated },
    });
  };

  const toggleMuhurtha = (key: MuhurthaConditionKey) => {
    onChange({ ...settings, muhurtha: { ...settings.muhurtha, [key]: !settings.muhurtha[key] } });
  };

  const resetEclipseForm = () => {
    setEditingId(null);
    setEclipseForm({ dateTimeIst: "", type: "solar", nakshatra: "", visibleCityKeys: [], enabled: true });
  };

  const saveEclipseEvent = () => {
    if (!eclipseForm.dateTimeIst || !eclipseForm.nakshatra || eclipseForm.visibleCityKeys.length === 0) {
      setCatalogError("Enter the eclipse date, IST time, Nakshatra, and at least one visible city.");
      return;
    }
    const dateTimeIst = `${eclipseForm.dateTimeIst}:00+05:30`;
    const event: EclipseEvent = {
      id: editingId ?? (crypto.randomUUID?.() ?? `eclipse-${Date.now()}`),
      dateTimeIst,
      type: eclipseForm.type,
      nakshatra: eclipseForm.nakshatra,
      visibleCityKeys: eclipseForm.visibleCityKeys,
      enabled: eclipseForm.enabled,
    };
    const updated = editingId
      ? eclipseEvents.map((item) => item.id === editingId ? event : item)
      : [...eclipseEvents, event];
    onEclipseEventsChange(updated.sort((a, b) => Date.parse(a.dateTimeIst) - Date.parse(b.dateTimeIst)));
    setCatalogError("");
    resetEclipseForm();
  };

  const editEclipseEvent = (event: EclipseEvent) => {
    setEditingId(event.id);
    setEclipseForm({
      dateTimeIst: event.dateTimeIst.slice(0, 16),
      type: event.type,
      nakshatra: event.nakshatra,
      visibleCityKeys: event.visibleCityKeys,
      enabled: event.enabled,
    });
    setCatalogError("");
  };

  const importEclipseFile = async (file?: File) => {
    if (!file) return;
    try {
      onEclipseEventsChange(parseEclipseCatalog(await file.text()));
      setCatalogError("");
    } catch (error) {
      setCatalogError(error instanceof Error ? error.message : "Could not read the eclipse JSON.");
    }
  };

  return (
    <section className="panel muhurtha-shell settings-shell">
      <div className="page-header settings-header">
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <img src="./logo.png" alt="e-Jataka" style={{ height: "42px", width: "42px", borderRadius: "8px", objectFit: "contain" }} />
          <div>
            <span className="eyebrow">Astrology Dashboard</span>
            <h1>Settings</h1>
          </div>
        </div>
      </div>

      <div className="settings-tabs" role="tablist" aria-label="Settings sections">
        <button type="button" role="tab" aria-selected={activeTab === "general"} className={activeTab === "general" ? "active" : ""} onClick={() => setActiveTab("general")}>General</button>
        <button type="button" role="tab" aria-selected={activeTab === "panchanga"} className={activeTab === "panchanga" ? "active" : ""} onClick={() => setActiveTab("panchanga")}>Panchanga</button>
        <button type="button" role="tab" aria-selected={activeTab === "muhurtha"} className={activeTab === "muhurtha" ? "active" : ""} onClick={() => setActiveTab("muhurtha")}>Muhurtha</button>
        <button type="button" role="tab" aria-selected={activeTab === "backup"} className={activeTab === "backup" ? "active" : ""} onClick={() => setActiveTab("backup")}>Backup</button>
        <button type="button" role="tab" aria-selected={activeTab === "logs"} className={activeTab === "logs" ? "active" : ""} onClick={() => setActiveTab("logs")}>Logs</button>
      </div>

      {activeTab === "general" ? (
        <section className="settings-section" role="tabpanel">
          <h2>General</h2>
          <p>Choose the default landing page, default city, and ayanamsha used for calculations across the application.</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "16px", marginTop: "16px" }}>
            <label className="settings-city-field">
              <span>Default Landing Page</span>
              <select
                value={settings.defaultLandingPage ?? "home"}
                onChange={(event) =>
                  onChange({
                    ...settings,
                    defaultLandingPage: event.target.value as LandingPageId,
                  })
                }
              >
                {LANDING_PAGE_OPTIONS.map((page) => (
                  <option key={page.value} value={page.value}>
                    {page.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="settings-city-field">
              <span>Default city</span>
              <select
                value={settings.defaultCityKey}
                onChange={(event) => onChange({ ...settings, defaultCityKey: event.target.value })}
              >
                {getAllCities().map((city) => <option key={city.key} value={city.key}>{city.isCustom ? `📍 ${city.name}` : city.name}</option>)}
              </select>
            </label>

            <label className="settings-city-field">
              <span>Ayanamsha</span>
              <select
                value={settings.ayanamsha ?? 1}
                onChange={(event) => onChange({ ...settings, ayanamsha: Number(event.target.value) as AyanamshaMode })}
              >
                {AYANAMSHAS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="settings-city-field">
              <span>Planet Names</span>
              <select
                value={settings.planetNaming ?? "sanskrit"}
                onChange={(event) =>
                  onChange({ ...settings, planetNaming: event.target.value as "english" | "sanskrit" })
                }
              >
                <option value="sanskrit">Sanskrit</option>
                <option value="english">English</option>
              </select>
            </label>

            <label className="settings-city-field">
              <span>Rashi Names</span>
              <select
                value={settings.rashiNaming ?? "sanskrit"}
                onChange={(event) =>
                  onChange({ ...settings, rashiNaming: event.target.value as "english" | "sanskrit" })
                }
              >
                <option value="sanskrit">Sanskrit</option>
                <option value="english">English</option>
              </select>
            </label>
          </div>
        </section>
      ) : activeTab === "backup" ? (
        <section className="backup-page-wrapper" role="tabpanel">
          {statusMessage && (
            <div className={`backup-status-toast ${statusMessage.type}`}>
              <span>{statusMessage.text}</span>
              <button
                type="button"
                onClick={() => setStatusMessage(null)}
                aria-label="Close notification"
              >
                ✕
              </button>
            </div>
          )}

          {/* Section 1: Individual Module Backups (Screenshot 1) */}
          <div className="backup-individual-card">
            <div className="backup-individual-header">
              <h2 className="backup-individual-title">
                <span>🧩</span> Individual Module Backups
              </h2>
              <p className="backup-individual-subtitle">
                Backup or restore specific modules independently.
              </p>
            </div>

            <div className="backup-modules-grid">
              {/* Card 1: Saved Profiles */}
              <div className="backup-subcard">
                <div className="subcard-info">
                  <h3 className="subcard-title-row">
                    <span>👥</span> Saved Profiles
                  </h3>
                  <p className="subcard-desc">
                    Saved birth charts and matching profiles.
                  </p>
                </div>
                <div className="subcard-actions">
                  <div className="subcard-btn-row">
                    <button
                      type="button"
                      className="backup-btn backup-btn-blue"
                      onClick={exportProfiles}
                    >
                      <span>📥</span> Backup
                    </button>
                    <button
                      type="button"
                      className="backup-btn backup-btn-orange"
                      onClick={() => profileInputRef.current?.click()}
                    >
                      <span>📤</span> Restore
                    </button>
                  </div>
                </div>
              </div>

              {/* Card 2: Muhurtha Tables */}
              <div className="backup-subcard">
                <div className="subcard-info">
                  <h3 className="subcard-title-row">
                    <span>🗓️</span> Muhurtha Tables (Manual Search)
                  </h3>
                  <p className="subcard-desc">
                    Saved Panchanga &amp; Muhurtha tables.
                  </p>
                </div>
                <div className="subcard-actions">
                  <div className="subcard-btn-row">
                    <button
                      type="button"
                      className="backup-btn backup-btn-blue"
                      onClick={exportMuhurthaTables}
                    >
                      <span>📥</span> Backup
                    </button>
                    <button
                      type="button"
                      className="backup-btn backup-btn-orange"
                      onClick={() => tablesInputRef.current?.click()}
                    >
                      <span>📤</span> Restore
                    </button>
                  </div>
                </div>
              </div>

              <div className="backup-subcard accent-teal">
                <div className="subcard-info">
                  <h3 className="subcard-title-row">
                    <span>📅</span> Muhurtha Finder Data &amp; Settings
                  </h3>
                  <p className="subcard-desc">Saved search results, calculated dates, and settings.</p>
                </div>
                <div className="subcard-actions">
                  <div className="subcard-btn-row">
                    <button type="button" className="backup-btn backup-btn-blue" onClick={() => {
                      downloadJsonFile(`ejataka-muhurtha-data-${getTodayDateStr()}.json`, createFinderDataBackup());
                      showStatus("Muhurtha Finder Data backup downloaded.", "success");
                    }}>
                      <span>📥</span> Backup Data
                    </button>
                    <button type="button" className="backup-btn backup-btn-orange"
                      onClick={() => finderDataInputRef.current?.click()}>
                      <span>📤</span> Restore Data
                    </button>
                    <input ref={finderDataInputRef} type="file" accept=".json,application/json" hidden
                      onChange={async (event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (!file) return;
                        try {
                          const count = restoreFinderDataBackup(await file.text());
                          showStatus(`Muhurtha Finder Data restored (${count} search${count === 1 ? "" : "es"}).`, "success");
                        } catch (error) {
                          showStatus(error instanceof Error ? error.message : "Could not restore Muhurtha Finder Data.", "error");
                        }
                      }} />
                  </div>
                  <div className="subcard-btn-row">
                    <button type="button" className="backup-btn backup-btn-blue" onClick={() => {
                      downloadJsonFile(`ejataka-muhurtha-settings-${getTodayDateStr()}.json`, createFinderSettingsBackup());
                      showStatus("Muhurtha Finder Settings & Profiles backup downloaded.", "success");
                    }}>
                      <span>📥</span> Backup Settings
                    </button>
                    <button type="button" className="backup-btn backup-btn-orange"
                      onClick={() => finderSettingsInputRef.current?.click()}>
                      <span>📤</span> Restore Settings
                    </button>
                    <input ref={finderSettingsInputRef} type="file" accept=".json,application/json" hidden
                      onChange={async (event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (!file) return;
                        try {
                          restoreFinderSettingsBackup(await file.text());
                          showStatus("Muhurtha Finder Settings & Profiles restored successfully.", "success");
                        } catch (error) {
                          showStatus(error instanceof Error ? error.message : "Could not restore Muhurtha Finder Settings.", "error");
                        }
                      }} />
                  </div>
                </div>
              </div>

              {/* Card 3: Global Notes (with red left accent) */}
              <div className="backup-subcard accent-red">
                <div className="subcard-info">
                  <h3 className="subcard-title-row">
                    <span>📝</span> Global Notes
                  </h3>
                  <p className="subcard-desc">
                    Custom notes and date reminders.
                  </p>
                </div>
                <div className="subcard-actions">
                  <div className="subcard-btn-row">
                    <button
                      type="button"
                      className="backup-btn backup-btn-blue"
                      onClick={exportGlobalNotes}
                    >
                      <span>📥</span> Backup
                    </button>
                    <button
                      type="button"
                      className="backup-btn backup-btn-orange"
                      onClick={() => notesInputRef.current?.click()}
                    >
                      <span>📤</span> Restore
                    </button>
                  </div>
                  <button
                    type="button"
                    className="backup-btn backup-btn-red"
                    onClick={clearGlobalNotes}
                  >
                    <span>🗑️</span> Clear Global Notes
                  </button>
                </div>
              </div>

              {/* Card 4: App Settings (with purple left accent) */}
              <div className="backup-subcard accent-purple">
                <div className="subcard-info">
                  <h3 className="subcard-title-row">
                    <span>⚙️</span> App Settings
                  </h3>
                  <p className="subcard-desc">
                    App preferences &amp; location defaults.
                  </p>
                </div>
                <div className="subcard-actions">
                  <div className="subcard-btn-row">
                    <button
                      type="button"
                      className="backup-btn backup-btn-blue"
                      onClick={exportAppSettingsBackup}
                    >
                      <span>📥</span> Backup
                    </button>
                    <button
                      type="button"
                      className="backup-btn backup-btn-orange"
                      onClick={() => settingsInputRef.current?.click()}
                    >
                      <span>📤</span> Restore
                    </button>
                  </div>
                  <button
                    type="button"
                    className="backup-btn backup-btn-red"
                    onClick={resetAppSettingsToDefaults}
                  >
                    <span>🔄</span> Reset to Defaults
                  </button>
                </div>
              </div>

              {/* Card 5: e-PATA Learning Data (with gold/amber left accent) */}
              <div className="backup-subcard accent-purple">
                <div className="subcard-info">
                  <h3 className="subcard-title-row">
                    <span>🎓</span> e-PATA Learning Data
                  </h3>
                  <p className="subcard-desc">
                    Watch progress, bookmarks &amp; course history.
                  </p>
                </div>
                <div className="subcard-actions">
                  <div className="subcard-btn-row">
                    <button
                      type="button"
                      className="backup-btn backup-btn-blue"
                      onClick={exportEpataBackup}
                    >
                      <span>📥</span> Backup
                    </button>
                    <button
                      type="button"
                      className="backup-btn backup-btn-orange"
                      onClick={() => epataInputRef.current?.click()}
                    >
                      <span>📤</span> Restore
                    </button>
                  </div>
                  <button
                    type="button"
                    className="backup-btn backup-btn-red"
                    onClick={clearEpataProgress}
                  >
                    <span>🗑️</span> Clear Learning Data
                  </button>
                </div>
              </div>

              {/* Card 6: Matchmaking Profiles & Rules (with teal left accent) */}
              <div className="backup-subcard accent-teal">
                <div className="subcard-info">
                  <h3 className="subcard-title-row">
                    <span>💞</span> Matchmaking Profiles &amp; Rules
                  </h3>
                  <p className="subcard-desc">
                    Rule presets, Ashtakuta weights, and Kuja Dosha conditions.
                  </p>
                </div>
                <div className="subcard-actions">
                  <div className="subcard-btn-row">
                    <button
                      type="button"
                      className="backup-btn backup-btn-blue"
                      onClick={exportMatchProfilesBackup}
                    >
                      <span>📥</span> Backup
                    </button>
                    <button
                      type="button"
                      className="backup-btn backup-btn-orange"
                      onClick={() => matchProfilesInputRef.current?.click()}
                    >
                      <span>📤</span> Restore
                    </button>
                  </div>
                  <button
                    type="button"
                    className="backup-btn backup-btn-red"
                    onClick={resetMatchProfilesToDefaults}
                  >
                    <span>🔄</span> Reset to Defaults
                  </button>
                </div>
              </div>

              {/* Card 7: Jataka Analyzer Settings */}
              <div className="backup-subcard accent-blue">
                <div className="subcard-info">
                  <h3 className="subcard-title-row">
                    <span>📋</span> Jataka Analyzer Settings
                  </h3>
                  <p className="subcard-desc">
                    Topics, profiles, Bhava rules, Special Conditions, and custom conditions.
                  </p>
                </div>
                <div className="subcard-actions">
                  <div className="subcard-btn-row">
                    <button
                      type="button"
                      className="backup-btn backup-btn-blue"
                      onClick={() => {
                        downloadJsonFile(`ejataka-jataka-analyzer-${getTodayDateStr()}.json`, createJatakaAnalyzerBackup());
                        showStatus("✓ Jataka Analyzer settings backup downloaded.", "success");
                      }}
                    >
                      <span>📥</span> Backup
                    </button>
                    <button
                      type="button"
                      className="backup-btn backup-btn-orange"
                      onClick={() => jatakaAnalyzerInputRef.current?.click()}
                    >
                      <span>📤</span> Restore
                    </button>
                    <input
                      ref={jatakaAnalyzerInputRef}
                      type="file"
                      accept=".json,application/json"
                      hidden
                      onChange={async (event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (!file) return;
                        try {
                          const { topicsCount } = restoreJatakaAnalyzerBackup(await file.text());
                          showStatus(`✓ Jataka Analyzer settings restored (${topicsCount} topic${topicsCount === 1 ? "" : "s"}).`, "success");
                        } catch (error) {
                          showStatus(
                            error instanceof Error ? error.message : "Could not restore Jataka Analyzer settings.",
                            "error",
                          );
                        }
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    className="backup-btn backup-btn-red"
                    onClick={() => {
                      if (window.confirm("Reset all Jataka Analyzer topics, profiles, and conditions to defaults?")) {
                        resetJatakaAnalyzerSettings();
                        showStatus("✓ Jataka Analyzer settings reset to defaults.", "success");
                      }
                    }}
                  >
                    <span>🔄</span> Reset to Defaults
                  </button>
                </div>
              </div>

              {/* Card 8: Matrimony Book */}
              <div className="backup-subcard accent-blue">
                <div className="subcard-info">
                  <h3 className="subcard-title-row">
                    <span>📖</span> Matrimony Book
                  </h3>
                  <p className="subcard-desc">
                    All saved Matrimony Books, match entries, contacts, Gotra &amp; notes.
                  </p>
                </div>
                <div className="subcard-actions">
                  <div className="subcard-btn-row">
                    <button
                      type="button"
                      className="backup-btn backup-btn-blue"
                      onClick={() => {
                        try {
                          const raw = localStorage.getItem("ejataka-matrimony-books") || "[]";
                          const books = JSON.parse(raw);
                          downloadJsonFile(`ejataka-matrimony-books-${getTodayDateStr()}.json`, {
                            app: "e-Jataka",
                            type: "ejataka-matrimony-books",
                            version: "1.0",
                            exportedAt: new Date().toISOString(),
                            data: books,
                          });
                          showStatus(`✓ Backed up ${Array.isArray(books) ? books.length : 0} Matrimony Book(s).`, "success");
                        } catch {
                          showStatus("Could not export Matrimony Books.", "error");
                        }
                      }}
                    >
                      <span>📥</span> Backup
                    </button>
                    <button
                      type="button"
                      className="backup-btn backup-btn-orange"
                      onClick={() => matrimonyBookInputRef.current?.click()}
                    >
                      <span>📤</span> Restore
                    </button>
                    <input
                      ref={matrimonyBookInputRef}
                      type="file"
                      accept=".json,application/json"
                      hidden
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        try {
                          const text = await file.text();
                          const parsed = JSON.parse(text);
                          const books = Array.isArray(parsed)
                            ? parsed
                            : Array.isArray(parsed?.data)
                              ? parsed.data
                              : parsed?.book
                                ? [parsed.book]
                                : null;
                          if (!books) {
                            throw new Error("Invalid Matrimony Books backup file.");
                          }
                          localStorage.setItem("ejataka-matrimony-books", JSON.stringify(books));
                          window.dispatchEvent(new CustomEvent("ejataka-matrimony-books-changed"));
                          showStatus(`✓ Restored ${books.length} Matrimony Book(s).`, "success");
                        } catch (error) {
                          showStatus(
                            error instanceof Error ? error.message : "Could not restore Matrimony Books.",
                            "error",
                          );
                        }
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Master Backup & Restore (Screenshot 2) */}
          <div className="backup-master-card">
            <div className="backup-master-header">
              <h2 className="backup-master-title">
                <span>🔮</span> Master Backup &amp; Restore
              </h2>
              <p className="backup-master-subtitle">
                Back up or restore Settings, Profiles, Tables, Muhurtha Finder, Notes, and e-PATA data together.
              </p>
            </div>
            <div className="backup-master-actions">
              <button
                type="button"
                className="backup-btn backup-btn-purple"
                onClick={exportMasterBackup}
              >
                <span>📥</span> Master Backup
              </button>
              <button
                type="button"
                className="backup-btn backup-btn-dark-orange"
                onClick={() => masterInputRef.current?.click()}
              >
                <span>📤</span> Master Restore
              </button>
            </div>
          </div>

          {/* Section 2b: Cloud Sync (Google Drive) */}
          <div
            className="backup-master-card"
            style={{
              marginTop: "24px",
              borderTop: "4px solid #3b82f6",
            }}
          >
            <div className="backup-master-header">
              <h2 className="backup-master-title" style={{ color: "#2563eb" }}>
                <span>☁️</span> Cloud Sync (Google Drive)
              </h2>
              <p className="backup-master-subtitle">
                Securely backup and restore profiles and progress directly on your drive.
              </p>
            </div>

            {!cloudSync.connected ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px", alignItems: "flex-start" }}>
                <button
                  type="button"
                  className="backup-btn"
                  style={{
                    background: "#3b82f6",
                    color: "#fff",
                    padding: "10px 18px",
                    borderRadius: "8px",
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    border: "none",
                    cursor: "pointer",
                  }}
                  onClick={() => void handleConnectGoogleDrive()}
                  disabled={cloudSync.state === "syncing"}
                >
                  <span>🔒</span> {cloudSync.state === "syncing" ? "Signing in…" : "Sign in with Google"}
                </button>

                <button
                  type="button"
                  onClick={() => setIsClientConfigOpen((p) => !p)}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    color: "#64748b",
                    cursor: "pointer",
                    fontSize: "0.8rem",
                  }}
                >
                  {isClientConfigOpen ? "▾ Hide Client ID settings" : "⚙️ Configure Google Client ID"}
                </button>

                {isClientConfigOpen && (
                  <div
                    style={{
                      width: "100%",
                      padding: "12px",
                      borderRadius: "10px",
                      background: "rgba(59, 130, 246, 0.06)",
                      border: "1px solid rgba(59, 130, 246, 0.2)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                    }}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                      <input
                        type="text"
                        value={clientIdInput}
                        onChange={(e) => setClientIdInput(e.target.value)}
                        placeholder="Paste Google OAuth Client ID (e.g. 12345-abc.apps.googleusercontent.com)"
                        style={{
                          flex: "1 1 220px",
                          minWidth: 0,
                          padding: "8px 10px",
                          borderRadius: "8px",
                          border: "1px solid rgba(148, 163, 184, 0.45)",
                          fontSize: "16px",
                          background: "transparent",
                          color: "inherit",
                        }}
                      />
                      <button
                        type="button"
                        className="backup-btn"
                        style={{ background: "#475569", color: "#fff" }}
                        onClick={handleSaveClientId}
                      >
                        Save ID
                      </button>
                    </div>
                    <ol style={{ margin: 0, paddingLeft: "18px", fontSize: "0.8rem", lineHeight: 1.5, opacity: 0.85 }}>
                      <li>You can reuse your <strong>e-Jyotisha</strong> Google Cloud OAuth Client ID (just add this app&apos;s URL to Authorized JavaScript origins), or create a new one in Google Cloud Console with <strong>Google Drive API</strong> enabled.</li>
                      <li>For production builds, set <code>VITE_GOOGLE_CLIENT_ID</code> in <code>apps/web/.env</code> so users never need to enter it.</li>
                    </ol>
                  </div>
                )}
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    padding: "10px 14px",
                    borderRadius: "10px",
                    background: "rgba(59, 130, 246, 0.08)",
                    border: "1px solid rgba(59, 130, 246, 0.25)",
                    fontSize: "0.88rem",
                  }}
                >
                  <div>
                    <strong>Connected{cloudSync.email ? `: ${cloudSync.email}` : ""}</strong>
                    <div style={{ fontSize: "0.8rem", opacity: 0.8, marginTop: "2px" }}>
                      {cloudSync.state === "syncing"
                        ? "Syncing with Google Drive…"
                        : cloudSync.state === "needs-reauth"
                          ? "Session expired — click Sync Now to reconnect"
                          : cloudSync.state === "offline"
                            ? "Offline — local changes will sync when online"
                            : cloudSync.state === "error"
                              ? (cloudSync.lastError || "Sync error")
                              : `${cloudSync.profilesCount} profile(s)${cloudSync.lastSyncedAt ? ` · Last synced ${new Date(cloudSync.lastSyncedAt).toLocaleString()}` : ""}`}
                    </div>
                  </div>
                  <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "0.85rem" }}>
                    <input
                      type="checkbox"
                      checked={cloudSync.autoSync}
                      onChange={(e) => setAutoSyncEnabled(e.target.checked)}
                    />
                    Auto-sync
                  </label>
                </div>

                <div className="backup-master-actions">
                  <button
                    type="button"
                    className="backup-btn"
                    style={{ background: "#3b82f6", color: "#fff" }}
                    onClick={() => void handleSyncNow()}
                    disabled={cloudSync.state === "syncing"}
                  >
                    <span>🔄</span> {cloudSync.state === "syncing" ? "Syncing…" : "Sync Now"}
                  </button>
                  <button
                    type="button"
                    className="backup-btn"
                    style={{ background: "#64748b", color: "#fff" }}
                    onClick={handleDisconnectGoogleDrive}
                  >
                    <span>🔌</span> Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Section 3: Collapsible Feed Source URLs (Advanced) */}
          <div
            className="backup-master-card"
            style={{
              marginTop: "24px",
              borderTop: "4px solid #6366f1",
            }}
          >
            <button
              type="button"
              onClick={() => setIsSourceConfigOpen((prev) => !prev)}
              style={{
                width: "100%",
                background: "none",
                border: "none",
                padding: 0,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                textAlign: "left",
                color: "inherit",
              }}
              aria-expanded={isSourceConfigOpen}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ fontSize: "1.3rem" }}>⚙️</span>
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: "1.05rem",
                      fontWeight: 700,
                      color: "inherit",
                    }}
                  >
                    Broadcast &amp; Lessons Source URLs (Advanced)
                  </h3>
                  <p
                    style={{
                      margin: "3px 0 0 0",
                      fontSize: "12.5px",
                      color: "var(--muted, #64748b)",
                    }}
                  >
                    Configure remote or local feed URLs for announcements and video lessons.
                  </p>
                </div>
              </div>
              <span
                style={{
                  fontSize: "18px",
                  transition: "transform 0.2s ease",
                  transform: isSourceConfigOpen ? "rotate(180deg)" : "rotate(0deg)",
                  color: "var(--muted, #64748b)",
                }}
              >
                ▼
              </span>
            </button>

            {isSourceConfigOpen && (
              <div
                style={{
                  marginTop: "18px",
                  paddingTop: "16px",
                  borderTop: "1px dashed rgba(100, 116, 139, 0.25)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px",
                }}
              >
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "12px",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      color: "var(--muted, #64748b)",
                      marginBottom: "6px",
                    }}
                  >
                    📢 Broadcast / Noticeboard URL (broadcast.json)
                  </label>
                  <input
                    type="url"
                    value={broadcastFeedInput}
                    onChange={(e) => setBroadcastFeedInput(e.target.value)}
                    placeholder="https://vaiswanara.com/jataka/broadcast.json or ./broadcast.json"
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: "1px solid var(--border, #cbd5e1)",
                      background: "var(--input-bg, #ffffff)",
                      color: "inherit",
                      fontSize: "13.5px",
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "12px",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      color: "var(--muted, #64748b)",
                      marginBottom: "6px",
                    }}
                  >
                    🎓 e-PATA Video Lessons URL (lessons.json)
                  </label>
                  <input
                    type="url"
                    value={lessonsFeedInput}
                    onChange={(e) => setLessonsFeedInput(e.target.value)}
                    placeholder="https://vaiswanara.com/jataka/lessons.json or ./lessons.json"
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: "1px solid var(--border, #cbd5e1)",
                      background: "var(--input-bg, #ffffff)",
                      color: "inherit",
                      fontSize: "13.5px",
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "4px" }}>
                  <button
                    type="button"
                    className="backup-btn backup-btn-green"
                    onClick={handleSaveFeedSources}
                    style={{ padding: "8px 16px", fontSize: "13px" }}
                  >
                    <span>💾</span> Save Feed Sources
                  </button>
                  <button
                    type="button"
                    className="backup-btn backup-btn-blue"
                    onClick={handleUseLocalFeeds}
                    style={{ padding: "8px 16px", fontSize: "13px" }}
                  >
                    <span>📁</span> Use Local Relative Files
                  </button>
                  <button
                    type="button"
                    className="backup-btn backup-btn-red"
                    onClick={handleResetFeedSources}
                    style={{ padding: "8px 16px", fontSize: "13px" }}
                  >
                    <span>🔄</span> Reset to Defaults
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Hidden File Inputs for Restoring Modules */}
          <input
            ref={profileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: "none" }}
            onChange={(e) => {
              void importProfiles(e.target.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
          <input
            ref={tablesInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: "none" }}
            onChange={(e) => {
              void importMuhurthaTables(e.target.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
          <input
            ref={notesInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: "none" }}
            onChange={(e) => {
              void importGlobalNotes(e.target.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
          <input
            ref={settingsInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: "none" }}
            onChange={(e) => {
              void importAppSettingsBackup(e.target.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
          <input
            ref={epataInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: "none" }}
            onChange={(e) => {
              void importEpataBackup(e.target.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
          <input
            ref={matchProfilesInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: "none" }}
            onChange={(e) => {
              void importMatchProfilesBackup(e.target.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
          <input
            ref={masterInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: "none" }}
            onChange={(e) => {
              void importMasterBackup(e.target.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
        </section>
      ) : activeTab === "logs" ? (
        <section className="backup-page-wrapper" role="tabpanel">
          {statusMessage && (
            <div className={`backup-status-toast ${statusMessage.type}`}>
              <span>{statusMessage.text}</span>
              <button type="button" onClick={() => setStatusMessage(null)}>×</button>
            </div>
          )}

          <div className="backup-logs-card" style={{ marginTop: 0 }}>
            <div className="backup-logs-header">
              <h2 className="backup-logs-title">
                <span>📋</span> User Activity &amp; Diagnostic Logs
              </h2>
              <p className="backup-logs-subtitle">
                User activities, warnings, and error diagnostics are recorded securely in this device's local storage only. Logs older than 7 days are automatically purged (maximum 500 entries).
              </p>
            </div>

            {/* Stats Chips */}
            <div className="backup-logs-stats-bar">
              <span className="backup-log-chip">
                <span>Total:</span> <strong>{logStats.total}</strong>
              </span>
              <span className="backup-log-chip chip-activity">
                <span>Activities:</span> <strong>{logStats.activities}</strong>
              </span>
              <span className="backup-log-chip chip-warn">
                <span>Warnings:</span> <strong>{logStats.warnings}</strong>
              </span>
              <span className="backup-log-chip chip-error">
                <span>Errors:</span> <strong>{logStats.errors}</strong>
              </span>
            </div>

            {/* Toolbar: Filter Buttons & Actions */}
            <div className="backup-logs-toolbar">
              <div className="backup-logs-filter-group" role="tablist" aria-label="Filter logs by level">
                <button
                  type="button"
                  className={`backup-log-filter-btn ${logFilter === "all" ? "active" : ""}`}
                  onClick={() => setLogFilter("all")}
                >
                  All ({logStats.total})
                </button>
                <button
                  type="button"
                  className={`backup-log-filter-btn ${logFilter === "activity" ? "active" : ""}`}
                  onClick={() => setLogFilter("activity")}
                >
                  Activities ({logStats.activities})
                </button>
                <button
                  type="button"
                  className={`backup-log-filter-btn ${logFilter === "warn" ? "active" : ""}`}
                  onClick={() => setLogFilter("warn")}
                >
                  Warnings ({logStats.warnings})
                </button>
                <button
                  type="button"
                  className={`backup-log-filter-btn ${logFilter === "error" ? "active" : ""}`}
                  onClick={() => setLogFilter("error")}
                >
                  Errors ({logStats.errors})
                </button>
              </div>

              <div className="backup-logs-actions-group">
                <button
                  type="button"
                  className="backup-btn backup-btn-teal"
                  onClick={handleDownloadLogs}
                  title="Download all logs as a formatted .txt text file"
                >
                  <span>📥</span> Download (.txt)
                </button>
                <button
                  type="button"
                  className="backup-btn backup-btn-blue"
                  onClick={handleCopyLogs}
                  title="Copy logs content to clipboard"
                >
                  <span>{isLogsCopied ? "✓" : "📋"}</span> {isLogsCopied ? "Copied!" : "Copy Logs"}
                </button>
                <button
                  type="button"
                  className="backup-btn backup-btn-red"
                  onClick={handleClearLogs}
                  title="Clear all stored logs from device"
                >
                  <span>🗑️</span> {clearLogsConfirm ? "Confirm Clear?" : "Clear Logs"}
                </button>
                <button
                  type="button"
                  className="backup-btn backup-btn-orange"
                  onClick={handleRefreshLogs}
                  title="Refresh logs from local storage"
                >
                  <span>🔄</span> Refresh
                </button>
              </div>
            </div>

            {/* Live Monospace Terminal / Viewer */}
            <div className="backup-logs-viewer" tabIndex={0} aria-label="Logs console output">
              {filteredLogs.length === 0 ? (
                <div className="backup-logs-empty">
                  <span className="backup-logs-empty-icon">📝</span>
                  <span>No log entries recorded for this filter.</span>
                </div>
              ) : (
                filteredLogs.slice().reverse().map((entry) => (
                  <div key={entry.id} className="backup-log-row">
                    <div className="backup-log-meta">
                      <span className="backup-log-time">{entry.timestamp}</span>
                      <span className={`backup-log-tag tag-${entry.level}`}>
                        {entry.level}
                      </span>
                      <span className="backup-log-category">[{entry.category}]</span>
                    </div>
                    <div className="backup-log-message">{entry.message}</div>
                    {entry.details && (
                      <div className="backup-log-details">{entry.details}</div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      ) : activeTab === "panchanga" ? (
        <section className="settings-section" role="tabpanel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
            <h2>Panchanga Shuddhi</h2>
            <button
              type="button"
              className="panchanga-table-action"
              style={{ fontSize: "12px", padding: "4px 12px" }}
              onClick={() => {
                onChange({
                  ...settings,
                  panchanga: DEFAULT_SETTINGS.panchanga,
                });
              }}
              title="Reset Panchanga Shuddhi to default auspicious values"
            >
              ↺ Reset to Defaults
            </button>
          </div>
          <p>Checked values are auspicious and appear green in Muhurtha Analysis. Unchecked values appear red. Changes save automatically.</p>
          <div className="settings-category-list">
            {categories.map((category) => {
              const options = PANCHANGA_OPTIONS[category.key] as readonly { key: number | string; label: string }[];
              const selected = settings.panchanga[category.key] as (number | string)[];
              return (
                <fieldset className="settings-category" key={category.key}>
                  <legend>{category.title}</legend>
                  <div className="settings-options">
                    {options.map((option) => (
                      <label className={`settings-option ${selected.includes(option.key) ? "selected" : ""}`} key={option.key}>
                        <input
                          type="checkbox"
                          checked={selected.includes(option.key)}
                          onChange={() => toggleValue(category.key, option.key)}
                        />
                        <span>{option.label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="settings-section muhurtha-settings-section" role="tabpanel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
            <h2>Muhurtha</h2>
            <button
              type="button"
              className="panchanga-table-action"
              style={{ fontSize: "12px", padding: "4px 12px" }}
              onClick={() => {
                onChange({
                  ...settings,
                  muhurtha: DEFAULT_SETTINGS.muhurtha,
                });
              }}
              title="Reset Muhurtha Dosha conditions to default values"
            >
              ↺ Reset to Defaults
            </button>
          </div>
          <p>Checked conditions appear in the Muhurtha Doshas section when they apply. Changes save automatically.</p>
          <fieldset className="settings-category">
            <legend>Dosha conditions</legend>
            <div className="settings-options">
              {MUHURTHA_CONDITIONS.map((condition) => (
                <label className={`settings-option ${settings.muhurtha[condition.key] ? "selected" : ""}`} key={condition.key}>
                  <input type="checkbox" checked={settings.muhurtha[condition.key]} onChange={() => toggleMuhurtha(condition.key)} />
                  <span>{condition.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="eclipse-catalog">
            <div className="eclipse-catalog-heading">
              <div><h3>Grahanam data</h3><p>Enter the event time in IST and choose the app cities where the eclipse is visible. The event time is converted to UTC internally; entries are saved in this browser, and JSON export keeps a file copy.</p></div>
              <div className="eclipse-catalog-actions">
                <button type="button" onClick={() => downloadEclipseCatalog(eclipseEvents)}>Download JSON</button>
                <button type="button" onClick={() => eclipseFileRef.current?.click()}>Import JSON</button>
                <input ref={eclipseFileRef} type="file" accept=".json,application/json" hidden onChange={(event) => { void importEclipseFile(event.target.files?.[0]); event.currentTarget.value = ""; }} />
              </div>
            </div>
            {catalogError && <p className="eclipse-catalog-error" role="alert">{catalogError}</p>}

            <div className="eclipse-event-list">
              {eclipseEvents.length === 0 && <p>No eclipse entries yet.</p>}
              {eclipseEvents.map((event) => (
                <article className="eclipse-event" key={event.id}>
                  <div><strong>{event.type === "solar" ? "Solar" : "Lunar"} · {event.nakshatra || "Nakshatra not set"}</strong><small>{event.dateTimeIst.slice(0, 16).replace("T", " ")} IST · Visible in {event.visibleCityKeys.map((key) => getAllCities().find((city) => city.key === key)?.name ?? key).join(", ") || "no selected cities"} · {event.enabled ? "Enabled" : "Disabled"}</small></div>
                  <div className="eclipse-event-actions">
                    <button type="button" onClick={() => editEclipseEvent(event)}>Edit</button>
                    <button type="button" onClick={() => onEclipseEventsChange(eclipseEvents.filter((item) => item.id !== event.id))}>Delete</button>
                  </div>
                </article>
              ))}
            </div>

            <div className="eclipse-form">
              <h3>{editingId ? "Edit eclipse" : "Add eclipse"}</h3>
              <label><span>Date &amp; time (IST)</span><input type="datetime-local" value={eclipseForm.dateTimeIst} onChange={(event) => setEclipseForm({ ...eclipseForm, dateTimeIst: event.target.value })} /></label>
              <label><span>Type</span><select value={eclipseForm.type} onChange={(event) => setEclipseForm({ ...eclipseForm, type: event.target.value as "solar" | "lunar" })}><option value="solar">Solar</option><option value="lunar">Lunar</option></select></label>
              <label><span>Eclipse Nakshatra</span><select value={eclipseForm.nakshatra} onChange={(event) => setEclipseForm({ ...eclipseForm, nakshatra: event.target.value })}><option value="">Select Nakshatra</option>{PANCHANGA_OPTIONS.nakshatra.map((item) => <option key={item.key} value={item.label}>{item.label}</option>)}</select></label>
              <fieldset className="eclipse-visible-cities">
                <legend>Visible in these cities</legend>
                <div className="eclipse-city-actions">
                  <button type="button" onClick={() => setEclipseForm({ ...eclipseForm, visibleCityKeys: getAllCities().filter((city) => city.timeZone === "Asia/Kolkata").map((city) => city.key) })}>Select India</button>
                  <button type="button" onClick={() => setEclipseForm({ ...eclipseForm, visibleCityKeys: getAllCities().map((city) => city.key) })}>Select all</button>
                  <button type="button" onClick={() => setEclipseForm({ ...eclipseForm, visibleCityKeys: [] })}>Clear</button>
                </div>
                <div className="eclipse-city-list">
                  {getAllCities().map((city) => <label key={city.key}><input type="checkbox" checked={eclipseForm.visibleCityKeys.includes(city.key)} onChange={() => setEclipseForm({ ...eclipseForm, visibleCityKeys: eclipseForm.visibleCityKeys.includes(city.key) ? eclipseForm.visibleCityKeys.filter((key) => key !== city.key) : [...eclipseForm.visibleCityKeys, city.key] })} /><span>{city.name}</span></label>)}
                </div>
              </fieldset>
              <label className="eclipse-enabled"><input type="checkbox" checked={eclipseForm.enabled} onChange={(event) => setEclipseForm({ ...eclipseForm, enabled: event.target.checked })} /><span>Use this entry in dosha calculations</span></label>
              <div className="eclipse-form-actions"><button type="button" onClick={saveEclipseEvent}>{editingId ? "Save changes" : "Add entry"}</button>{editingId && <button type="button" onClick={resetEclipseForm}>Cancel edit</button>}</div>
            </div>
          </div>
        </section>
      )}

      <footer
        className="app-footer"
        style={{
          marginTop: "28px",
          padding: "16px 8px 8px",
          borderTop: "1px solid var(--border)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          fontSize: "11px",
          color: "var(--muted)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <img src="./logo.png" alt="e-Jataka" style={{ height: "18px", width: "18px", objectFit: "contain", borderRadius: "4px" }} />
          <strong style={{ color: "var(--text)" }}>e-Jataka Settings</strong>
          <span>• Vedic Astrology Suite</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span>Git Build:</span>
          <span style={{ color: "var(--gold)", fontWeight: 700 }}>
            #{BUILD_INFO.build} ({BUILD_INFO.commit})
          </span>
          <span>• {BUILD_INFO.date}</span>
        </div>
      </footer>
    </section>
  );
}
