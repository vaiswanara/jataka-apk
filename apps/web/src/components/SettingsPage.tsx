import { useRef, useState } from "react";
import { getAllCities } from "../engine/cities";
import { AYANAMSHAS, type AyanamshaMode } from "../engine/panchangam";
import { MUHURTHA_CONDITIONS, PANCHANGA_OPTIONS, DEFAULT_SETTINGS, type AppSettings, type MuhurthaConditionKey, type PanchangaPreferences } from "../lib/settings";
import { downloadEclipseCatalog, parseEclipseCatalog, type EclipseEvent } from "../lib/eclipseCatalog";
import { BUILD_INFO } from "../lib/buildInfo";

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
  const [activeTab, setActiveTab] = useState<"general" | "panchanga" | "muhurtha" | "backup">("general");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [eclipseForm, setEclipseForm] = useState({ dateTimeIst: "", type: "solar" as "solar" | "lunar", nakshatra: "", visibleCityKeys: [] as string[], enabled: true });
  const [catalogError, setCatalogError] = useState("");
  const [backupMessage, setBackupMessage] = useState("");
  const [profileBackupMessage, setProfileBackupMessage] = useState("");
  const eclipseFileRef = useRef<HTMLInputElement>(null);
  const backupFileRef = useRef<HTMLInputElement>(null);
  const profileFileRef = useRef<HTMLInputElement>(null);

  const getSavedProfilesCount = () => {
    try {
      const raw = localStorage.getItem("ejataka-birth-profiles");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.length : 0;
    } catch {
      return 0;
    }
  };

  const exportFullBackup = () => {
    try {
      const backup = {
        appName: "e-Jataka",
        version: "1.0",
        exportedAt: new Date().toISOString(),
        data: {
          settings: localStorage.getItem("ejataka-settings"),
          birthProfiles: localStorage.getItem("ejataka-birth-profiles"),
          panchangaTables: localStorage.getItem("ejataka-panchanga-tables"),
          globalNotes: localStorage.getItem("ejataka-global-notes"),
          eclipseEvents: localStorage.getItem("ejataka-eclipse-events"),
          chartOptions: localStorage.getItem("ejataka-chart-options"),
          theme: localStorage.getItem("ejataka-theme"),
          collapsedSections: localStorage.getItem("ejataka-collapsed-sections"),
        },
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `e-jataka-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setBackupMessage("✓ Full backup exported successfully!");
    } catch {
      setBackupMessage("Failed to export backup.");
    }
  };

  const importFullBackup = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || !parsed.data) {
        throw new Error("Invalid backup format: missing data container.");
      }
      const data = parsed.data;
      if (typeof data.settings === "string") localStorage.setItem("ejataka-settings", data.settings);
      if (typeof data.birthProfiles === "string") localStorage.setItem("ejataka-birth-profiles", data.birthProfiles);
      if (typeof data.panchangaTables === "string") localStorage.setItem("ejataka-panchanga-tables", data.panchangaTables);
      if (typeof data.globalNotes === "string") localStorage.setItem("ejataka-global-notes", data.globalNotes);
      if (typeof data.eclipseEvents === "string") localStorage.setItem("ejataka-eclipse-events", data.eclipseEvents);
      if (typeof data.chartOptions === "string") localStorage.setItem("ejataka-chart-options", data.chartOptions);
      if (typeof data.theme === "string") localStorage.setItem("ejataka-theme", data.theme);
      if (typeof data.collapsedSections === "string") localStorage.setItem("ejataka-collapsed-sections", data.collapsedSections);

      setBackupMessage("✓ Backup restored successfully! Reloading in 1s to apply changes...");
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (error) {
      setBackupMessage(error instanceof Error ? `Restore failed: ${error.message}` : "Restore failed.");
    }
  };

  const exportBirthProfilesBackup = () => {
    try {
      const raw = localStorage.getItem("ejataka-birth-profiles") || "[]";
      const parsed = JSON.parse(raw);
      const count = Array.isArray(parsed) ? parsed.length : 0;
      const backup = {
        type: "ejataka-birth-profiles",
        version: "1.0",
        exportedAt: new Date().toISOString(),
        profiles: parsed,
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `ejataka-birth-profiles-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setProfileBackupMessage(`✓ Exported ${count} birth profile(s) successfully!`);
    } catch {
      setProfileBackupMessage("Failed to export birth profiles.");
    }
  };

  const importBirthProfilesBackup = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const profilesArray = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.profiles)
          ? parsed.profiles
          : Array.isArray(parsed?.data?.birthProfiles)
            ? (typeof parsed.data.birthProfiles === "string" ? JSON.parse(parsed.data.birthProfiles) : parsed.data.birthProfiles)
            : null;

      if (!profilesArray || !Array.isArray(profilesArray)) {
        throw new Error("Invalid file: could not find valid birth profiles list.");
      }

      // Read existing
      const existingRaw = localStorage.getItem("ejataka-birth-profiles") || "[]";
      let existing: Array<{ id?: string; name?: string }> = [];
      try {
        existing = JSON.parse(existingRaw);
        if (!Array.isArray(existing)) existing = [];
      } catch {
        existing = [];
      }

      const mergedMap = new Map<string, unknown>();
      existing.forEach((p) => {
        const key = p.id || p.name;
        if (key) mergedMap.set(key, p);
      });
      profilesArray.forEach((p: { id?: string; name?: string }) => {
        const key = p.id || p.name;
        if (key) mergedMap.set(key, p);
      });

      const nextProfiles = Array.from(mergedMap.values());
      localStorage.setItem("ejataka-birth-profiles", JSON.stringify(nextProfiles));
      setProfileBackupMessage(`✓ Restored successfully! Total saved profiles: ${nextProfiles.length}.`);
    } catch (err) {
      setProfileBackupMessage(err instanceof Error ? `Import failed: ${err.message}` : "Import failed.");
    }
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
          <img src="/logo.png" alt="e-Muhurtha" style={{ height: "42px", width: "42px", borderRadius: "8px", objectFit: "contain" }} />
          <div>
            <span className="eyebrow">Astrology Dashboard</span>
            <h1>Settings</h1>
          </div>
        </div>
        <button className="settings-back" type="button" onClick={onBack}>← e-Muhurtha</button>
      </div>

      <div className="settings-tabs" role="tablist" aria-label="Settings sections">
        <button type="button" role="tab" aria-selected={activeTab === "general"} className={activeTab === "general" ? "active" : ""} onClick={() => setActiveTab("general")}>General</button>
        <button type="button" role="tab" aria-selected={activeTab === "panchanga"} className={activeTab === "panchanga" ? "active" : ""} onClick={() => setActiveTab("panchanga")}>Panchanga</button>
        <button type="button" role="tab" aria-selected={activeTab === "muhurtha"} className={activeTab === "muhurtha" ? "active" : ""} onClick={() => setActiveTab("muhurtha")}>Muhurtha</button>
        <button type="button" role="tab" aria-selected={activeTab === "backup"} className={activeTab === "backup" ? "active" : ""} onClick={() => setActiveTab("backup")}>Backup</button>
      </div>

      {activeTab === "general" ? (
        <section className="settings-section" role="tabpanel">
          <h2>General</h2>
          <p>Choose the default city and ayanamsha used for calculations across the application.</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "16px", marginTop: "16px" }}>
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
        <section className="settings-section" role="tabpanel">
          <h2>Backup &amp; Restore</h2>
          <p style={{ margin: "4px 0 20px", color: "var(--muted)", fontSize: "13px" }}>
            Manage and backup your e-Jataka birth profiles and complete application data securely.
          </p>

          {/* Section 1: Birth Profiles Backup & Restore */}
          <div style={{ padding: "18px", border: "1px solid var(--border)", borderRadius: "10px", background: "var(--bg-2)", marginBottom: "20px" }}>
            <h3 style={{ margin: "0 0 6px", fontSize: "16px", color: "var(--gold)" }}>
              👤 Birth Profiles Backup &amp; Restore
            </h3>
            <p style={{ margin: "0 0 14px", color: "var(--muted)", fontSize: "13px" }}>
              Currently saved profiles: <strong>{getSavedProfilesCount()}</strong> profile(s) in browser storage. Export them to keep a safe personal copy or restore them anytime.
            </p>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
              <button
                type="button"
                className="panchanga-table-action"
                style={{ padding: "8px 16px", background: "var(--gold-soft)", borderColor: "var(--gold)", color: "var(--gold)" }}
                onClick={exportBirthProfilesBackup}
              >
                📥 Export Birth Profiles (JSON)
              </button>
              <button
                type="button"
                className="panchanga-table-action"
                style={{ padding: "8px 16px" }}
                onClick={() => profileFileRef.current?.click()}
              >
                📤 Restore Birth Profiles (JSON)
              </button>
              <input
                ref={profileFileRef}
                type="file"
                accept=".json,application/json"
                style={{ display: "none" }}
                onChange={(e) => {
                  void importBirthProfilesBackup(e.target.files?.[0]);
                  e.currentTarget.value = "";
                }}
              />
            </div>
            {profileBackupMessage && (
              <p style={{ marginTop: "12px", color: profileBackupMessage.startsWith("✓") ? "var(--green)" : "var(--red)", fontSize: "13px", fontWeight: 600 }}>
                {profileBackupMessage}
              </p>
            )}
          </div>

          {/* Section 2: Full Application Data Backup & Restore */}
          <div style={{ padding: "18px", border: "1px solid var(--border)", borderRadius: "10px", background: "var(--bg-2)" }}>
            <h3 style={{ margin: "0 0 6px", fontSize: "16px", color: "var(--gold)" }}>
              🗄️ Full Application Data Backup &amp; Restore
            </h3>
            <p style={{ margin: "0 0 14px", color: "var(--muted)", fontSize: "13px" }}>
              Save all your settings, birth profiles, panchanga tables, personal notes, and eclipse events to a single JSON backup file, or restore them anytime.
            </p>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
              <button
                type="button"
                className="panchanga-table-action"
                style={{ padding: "8px 16px", background: "var(--gold-soft)", borderColor: "var(--gold)", color: "var(--gold)" }}
                onClick={exportFullBackup}
              >
                📥 Export Full Backup (JSON)
              </button>
              <button
                type="button"
                className="panchanga-table-action"
                style={{ padding: "8px 16px" }}
                onClick={() => backupFileRef.current?.click()}
              >
                📤 Restore Full Backup (JSON)
              </button>
              <input
                ref={backupFileRef}
                type="file"
                accept=".json,application/json"
                style={{ display: "none" }}
                onChange={(e) => {
                  void importFullBackup(e.target.files?.[0]);
                  e.currentTarget.value = "";
                }}
              />
            </div>
            {backupMessage && (
              <p style={{ marginTop: "12px", color: backupMessage.startsWith("✓") ? "var(--green)" : "var(--red)", fontSize: "13px", fontWeight: 600 }}>
                {backupMessage}
              </p>
            )}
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
          <img src="/logo.png" alt="e-Muhurtha" style={{ height: "18px", width: "18px", objectFit: "contain", borderRadius: "4px" }} />
          <strong style={{ color: "var(--text)" }}>e-Muhurtha Settings</strong>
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
