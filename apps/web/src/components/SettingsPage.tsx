import { useState } from "react";
import { CITIES } from "../engine/cities";
import { PANCHANGA_OPTIONS, type AppSettings, type PanchangaPreferences } from "../lib/settings";

interface SettingsPageProps {
  settings: AppSettings;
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

export default function SettingsPage({ settings, onChange, onBack }: SettingsPageProps) {
  const [activeTab, setActiveTab] = useState<"general" | "panchanga">("general");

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
      ) : (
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
      )}
    </section>
  );
}
