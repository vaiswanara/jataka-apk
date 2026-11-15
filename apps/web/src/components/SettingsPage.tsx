import { useRef, useState } from "react";
import { CITIES } from "../engine/cities";
import { MUHURTHA_CONDITIONS, PANCHANGA_OPTIONS, type AppSettings, type MuhurthaConditionKey, type PanchangaPreferences } from "../lib/settings";
import { downloadEclipseCatalog, parseEclipseCatalog, type EclipseEvent } from "../lib/eclipseCatalog";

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
  const [activeTab, setActiveTab] = useState<"general" | "panchanga" | "muhurtha">("general");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [eclipseForm, setEclipseForm] = useState({ dateTimeIst: "", type: "solar" as "solar" | "lunar", nakshatra: "", visibleCityKeys: [] as string[], enabled: true });
  const [catalogError, setCatalogError] = useState("");
  const eclipseFileRef = useRef<HTMLInputElement>(null);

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
        <div>
          <span className="eyebrow">Astrology Dashboard</span>
          <h1>Settings</h1>
        </div>
        <button className="settings-back" type="button" onClick={onBack}>← Muhurtha</button>
      </div>

      <div className="settings-tabs" role="tablist" aria-label="Settings sections">
        <button type="button" role="tab" aria-selected={activeTab === "general"} className={activeTab === "general" ? "active" : ""} onClick={() => setActiveTab("general")}>General</button>
        <button type="button" role="tab" aria-selected={activeTab === "panchanga"} className={activeTab === "panchanga" ? "active" : ""} onClick={() => setActiveTab("panchanga")}>Panchanga</button>
        <button type="button" role="tab" aria-selected={activeTab === "muhurtha"} className={activeTab === "muhurtha" ? "active" : ""} onClick={() => setActiveTab("muhurtha")}>Muhurtha</button>
      </div>

      {activeTab === "general" ? (
        <section className="settings-section" role="tabpanel">
          <h2>General</h2>
          <p>Choose the city used by default in Muhurtha Analysis.</p>
          <label className="settings-city-field">
            <span>Default city</span>
            <select
              value={settings.defaultCityKey}
              onChange={(event) => onChange({ ...settings, defaultCityKey: event.target.value })}
            >
              {CITIES.map((city) => <option key={city.key} value={city.key}>{city.name}</option>)}
            </select>
          </label>
        </section>
      ) : activeTab === "panchanga" ? (
        <section className="settings-section" role="tabpanel">
          <h2>Panchanga Shuddhi</h2>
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
          <h2>Muhurtha</h2>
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
                  <div><strong>{event.type === "solar" ? "Solar" : "Lunar"} · {event.nakshatra || "Nakshatra not set"}</strong><small>{event.dateTimeIst.slice(0, 16).replace("T", " ")} IST · Visible in {event.visibleCityKeys.map((key) => CITIES.find((city) => city.key === key)?.name ?? key).join(", ") || "no selected cities"} · {event.enabled ? "Enabled" : "Disabled"}</small></div>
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
                  <button type="button" onClick={() => setEclipseForm({ ...eclipseForm, visibleCityKeys: CITIES.filter((city) => city.timeZone === "Asia/Kolkata").map((city) => city.key) })}>Select India</button>
                  <button type="button" onClick={() => setEclipseForm({ ...eclipseForm, visibleCityKeys: CITIES.map((city) => city.key) })}>Select all</button>
                  <button type="button" onClick={() => setEclipseForm({ ...eclipseForm, visibleCityKeys: [] })}>Clear</button>
                </div>
                <div className="eclipse-city-list">
                  {CITIES.map((city) => <label key={city.key}><input type="checkbox" checked={eclipseForm.visibleCityKeys.includes(city.key)} onChange={() => setEclipseForm({ ...eclipseForm, visibleCityKeys: eclipseForm.visibleCityKeys.includes(city.key) ? eclipseForm.visibleCityKeys.filter((key) => key !== city.key) : [...eclipseForm.visibleCityKeys, city.key] })} /><span>{city.name}</span></label>)}
                </div>
              </fieldset>
              <label className="eclipse-enabled"><input type="checkbox" checked={eclipseForm.enabled} onChange={(event) => setEclipseForm({ ...eclipseForm, enabled: event.target.checked })} /><span>Use this entry in dosha calculations</span></label>
              <div className="eclipse-form-actions"><button type="button" onClick={saveEclipseEvent}>{editingId ? "Save changes" : "Add entry"}</button>{editingId && <button type="button" onClick={resetEclipseForm}>Cancel edit</button>}</div>
            </div>
          </div>
        </section>
      )}
    </section>
  );
}
