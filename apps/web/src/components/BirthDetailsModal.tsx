import { useEffect, useState, type ReactNode } from "react";
import { cityByKey, type City } from "../engine/cities";
import { utcOffsetHours } from "../lib/format";
import {
  DEFAULT_PROFILE_CATEGORIES,
  PROFILE_CATEGORIES_CHANGE_EVENT,
  readBirthProfiles,
  readProfileCategories,
  saveBirthProfile,
  saveProfileCategories,
  displayBirthDate,
  type BirthProfile,
  type ProfileCategory,
  type ProfileCategoryMeta,
} from "../lib/profiles";
import GotraAutocomplete from "./GotraAutocomplete";
import CategoryManagerModal, { type CategoryManagerItem } from "./CategoryManagerModal";

export interface BirthDetailsModalProps {
  isOpen: boolean;
  title: string;
  onClose: () => void;

  // Optional tabs (Jataka / Match)
  showTabs?: boolean;
  activeTab?: "manual" | "saved";
  onTabChange?: (tab: "manual" | "saved") => void;
  savedTabLabel?: string;
  savedProfiles?: BirthProfile[];
  onLoadProfile?: (profile: BirthProfile) => void;
  onDeleteProfile?: (profile: BirthProfile) => void;
  onNewProfile?: () => void;

  // Form values
  name: string;
  onNameChange: (value: string) => void;
  namePlaceholder?: string;
  nameLabel?: string;
  gender: string;
  onGenderChange: (value: string) => void;
  date: string;
  onDateChange: (value: string) => void;
  time: string;
  onTimeChange: (value: string) => void;
  category: ProfileCategory;
  onCategoryChange: (value: ProfileCategory) => void;

  // Place & coordinates
  allCities: City[];
  cityKey: string;
  onSelectCity: (cityKey: string, city: City) => void;
  showManualCoords: boolean;
  onShowManualCoordsChange: (value: boolean) => void;
  manualPlaceName: string;
  onManualPlaceNameChange: (value: string) => void;
  manualLatitude: number;
  onManualLatitudeChange: (value: number) => void;
  manualLongitude: number;
  onManualLongitudeChange: (value: number) => void;
  manualTzOffset: number;
  onManualTzOffsetChange: (value: number) => void;
  displayPlace: string;
  onOpenMap: () => void;

  // Additional Info (Gotram + Notes)
  hideCategory?: boolean;
  gotram: string;
  gotraId?: string;
  onGotramChange: (text: string, gotraId?: string) => void;
  notes: string;
  onNotesChange: (value: string) => void;
  notesLabel?: string;
  extraAddInfo?: ReactNode;

  // Feedback & Actions
  statusMessage?: string;
  primaryActionLabel?: string;
  onPrimaryAction: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

export default function BirthDetailsModal({
  isOpen,
  title,
  onClose,
  showTabs = true,
  activeTab = "manual",
  onTabChange,
  savedTabLabel,
  savedProfiles = [],
  onLoadProfile,
  onDeleteProfile,
  onNewProfile,
  name,
  onNameChange,
  namePlaceholder = "Enter name here...",
  nameLabel = "Name (to Save Profile)",
  gender,
  onGenderChange,
  date,
  onDateChange,
  time,
  onTimeChange,
  category,
  onCategoryChange,
  allCities,
  cityKey,
  onSelectCity,
  onShowManualCoordsChange,
  manualPlaceName,
  onManualPlaceNameChange,
  manualLatitude,
  onManualLatitudeChange,
  manualLongitude,
  onManualLongitudeChange,
  manualTzOffset,
  onManualTzOffsetChange,
  displayPlace,
  onOpenMap,
  hideCategory = false,
  gotram,
  gotraId,
  onGotramChange,
  notes,
  onNotesChange,
  notesLabel = "Additional Details / Notes (Optional)",
  extraAddInfo,
  statusMessage,
  primaryActionLabel = "Apply",
  onPrimaryAction,
  secondaryActionLabel = "Save Profile",
  onSecondaryAction,
}: BirthDetailsModalProps) {
  const [isCoordsOpen, setIsCoordsOpen] = useState(false);
  const [localSubTab, setLocalSubTab] = useState<"manual" | "info">("manual");
  const [categories, setCategories] = useState<ProfileCategoryMeta[]>(readProfileCategories);
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsCoordsOpen(false);
      setLocalSubTab("manual");
    }
  }, [isOpen]);

  useEffect(() => {
    const syncCategories = () => setCategories(readProfileCategories());
    window.addEventListener(PROFILE_CATEGORIES_CHANGE_EVENT, syncCategories);
    return () => window.removeEventListener(PROFILE_CATEGORIES_CHANGE_EVENT, syncCategories);
  }, []);

  if (!isOpen) return null;

  const handleSaveCategories = (nextItems: CategoryManagerItem[], deletedValues: string[]) => {
    saveProfileCategories(nextItems);
    setCategories(nextItems);
    if (deletedValues.length > 0) {
      const deletedSet = new Set(deletedValues);
      if (deletedSet.has(category)) {
        onCategoryChange("other");
      }
      for (const p of readBirthProfiles()) {
        if (p.category && deletedSet.has(p.category)) {
          saveBirthProfile({ ...p, category: "other" });
        }
      }
    }
  };

  return (
    <>
      <div
        className="birth-modal-backdrop"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <section
          className="birth-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="birth-modal-title"
        >
          <header className="birth-modal-header">
            <h2 id="birth-modal-title">{title}</h2>
            <div className="birth-modal-header-actions">
              {onNewProfile && (
                <button type="button" className="birth-new-button" onClick={onNewProfile}>
                  New
                </button>
              )}
              <button
                type="button"
                className="birth-modal-close"
                onClick={onClose}
                aria-label="Close birth details"
              >
                ×
              </button>
            </div>
          </header>

          <div className="birth-profile-tabs" role="tablist" aria-label="Birth profile options">
            <button
              type="button"
              role="tab"
              aria-selected={(!showTabs || activeTab !== "saved") && localSubTab === "manual"}
              className={(!showTabs || activeTab !== "saved") && localSubTab === "manual" ? "active" : ""}
              onClick={() => {
                setLocalSubTab("manual");
                onTabChange?.("manual");
              }}
            >
              Input
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={(!showTabs || activeTab !== "saved") && localSubTab === "info"}
              className={(!showTabs || activeTab !== "saved") && localSubTab === "info" ? "active" : ""}
              onClick={() => {
                setLocalSubTab("info");
                onTabChange?.("manual");
              }}
            >
              Add Info
            </button>
            {showTabs && onTabChange && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "saved"}
                className={activeTab === "saved" ? "active" : ""}
                onClick={() => onTabChange("saved")}
              >
                {savedTabLabel ||
                  `Saved${savedProfiles.length > 0 ? ` (${savedProfiles.length})` : ""}`}
              </button>
            )}
          </div>

          {showTabs && activeTab === "saved" ? (
            <div className="saved-birth-profiles" role="tabpanel">
              <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "0.5rem" }}>
                <a
                  href="?page=profiles"
                  style={{
                    fontSize: "0.8rem",
                    color: "var(--jk-accent)",
                    fontWeight: 600,
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.3rem",
                  }}
                  onClick={(e) => {
                    e.preventDefault();
                    window.location.search = "?page=profiles";
                  }}
                >
                  📖 Manage in Profile Book →
                </a>
              </div>
              {savedProfiles.length > 0 ? (
                savedProfiles.map((profile) => (
                  <div className="saved-birth-profile" key={profile.id}>
                    <button
                      type="button"
                      className="saved-birth-profile-select"
                      onClick={() => onLoadProfile?.(profile)}
                    >
                      <strong>{profile.name}</strong>
                      <span>
                        {displayBirthDate(profile.date)} · {(profile.time || "").slice(0, 5)} ·{" "}
                        {profile.manualCoords ? profile.placeName : cityByKey(profile.cityKey).name}
                      </span>
                    </button>
                    <div className="saved-birth-profile-actions">
                      <button
                        type="button"
                        className="saved-birth-profile-action"
                        onClick={() => onLoadProfile?.(profile)}
                        aria-label={`Edit ${profile.name}`}
                        title="Edit profile"
                      >
                        ✏️
                      </button>
                      {onDeleteProfile && (
                        <button
                          type="button"
                          className="saved-birth-profile-action delete"
                          onClick={() => onDeleteProfile(profile)}
                          aria-label={`Delete ${profile.name}`}
                          title="Delete profile"
                        >
                          🗑️
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <p className="saved-profiles-empty">
                  No saved profiles yet. Enter details and choose Save Profile.
                </p>
              )}
            </div>
          ) : localSubTab === "info" ? (
            <div className="birth-modal-content" role="tabpanel">
              <div className="birth-add-info-fields">
                {!hideCategory && (
                  <label className="birth-modal-field">
                    <span>Category</span>
                    <select
                      value={category || "family"}
                      onChange={(e) => {
                        if (e.target.value === "__manage__") {
                          setIsCategoryManagerOpen(true);
                          return;
                        }
                        onCategoryChange(e.target.value);
                      }}
                    >
                      {categories.map((cat) => (
                        <option key={cat.value} value={cat.value}>
                          {cat.icon} {cat.label}
                        </option>
                      ))}
                      <option value="__manage__">➕ Add / Manage Categories...</option>
                    </select>
                  </label>
                )}

                {extraAddInfo}

                <div className="birth-modal-field">
                  <span>Gotram &amp; Pravara (Optional)</span>
                  <GotraAutocomplete
                    placeholder="Optional: Search Gotram or Rishi..."
                    value={gotram}
                    selectedId={gotraId}
                    onChange={onGotramChange}
                  />
                </div>

                <label className="birth-modal-field">
                  <span>{notesLabel}</span>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => onNotesChange(e.target.value)}
                    placeholder="Optional notes, profession, family details..."
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="birth-modal-content" role="tabpanel">
              <div className="birth-modal-fields">
                <label className="birth-modal-field birth-name-field">
                  <span>{nameLabel}</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => onNameChange(e.target.value)}
                    placeholder={namePlaceholder}
                    autoComplete="name"
                  />
                </label>

                <label className="birth-modal-field birth-gender-field">
                  <span>Gender</span>
                  <select
                    value={gender === "Female" ? "Female" : "Male"}
                    onChange={(e) => onGenderChange(e.target.value)}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </label>

                <div className="birth-datetime-map-row">
                  <label className="birth-modal-field">
                    <span>Date</span>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => onDateChange(e.target.value)}
                      required
                    />
                  </label>
                  <label className="birth-modal-field">
                    <span>Time</span>
                    <input
                      type="time"
                      value={(time || "12:00").slice(0, 5)}
                      onChange={(e) => onTimeChange(e.target.value)}
                      required
                    />
                  </label>
                  <button
                    type="button"
                    className="birth-map-trigger-btn"
                    onClick={onOpenMap}
                    title="Search or choose a place on the map"
                  >
                    📍 Map
                  </button>
                </div>
              </div>

              <details className="birth-manual-coordinates" open={isCoordsOpen}>
                <summary
                  onClick={(e) => {
                    e.preventDefault();
                    setIsCoordsOpen((v) => !v);
                  }}
                >
                  Manual Coordinates ({displayPlace}) {isCoordsOpen ? "▴" : "▾"}
                </summary>
                {isCoordsOpen && (
                  <div className="birth-coordinate-fields">
                    <label className="birth-modal-field birth-city-select-field">
                      <span>Place (City List)</span>
                      <select
                        value={cityKey}
                        onChange={(e) => {
                          const city = cityByKey(e.target.value);
                          onSelectCity(e.target.value, city);
                          onShowManualCoordsChange(false);
                          onManualPlaceNameChange(city.name);
                          onManualLatitudeChange(city.latitude);
                          onManualLongitudeChange(city.longitude);
                          onManualTzOffsetChange(utcOffsetHours(city.timeZone, new Date()));
                        }}
                        aria-label="Place of birth"
                      >
                        {allCities.map((city) => (
                          <option key={city.key} value={city.key}>
                            {city.name}
                            {city.isCustom ? " (Custom)" : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="birth-modal-field">
                      <span>Place Name</span>
                      <input
                        type="text"
                        value={manualPlaceName}
                        onChange={(e) => {
                          onShowManualCoordsChange(true);
                          onManualPlaceNameChange(e.target.value);
                        }}
                      />
                    </label>
                    <label className="birth-modal-field">
                      <span>Latitude</span>
                      <input
                        type="number"
                        step="0.0001"
                        value={manualLatitude}
                        onChange={(e) => {
                          onShowManualCoordsChange(true);
                          onManualLatitudeChange(Number(e.target.value));
                        }}
                      />
                    </label>
                    <label className="birth-modal-field">
                      <span>Longitude</span>
                      <input
                        type="number"
                        step="0.0001"
                        value={manualLongitude}
                        onChange={(e) => {
                          onShowManualCoordsChange(true);
                          onManualLongitudeChange(Number(e.target.value));
                        }}
                      />
                    </label>
                    <label className="birth-modal-field">
                      <span>Timezone Offset (UTC hours)</span>
                      <input
                        type="number"
                        step="0.25"
                        value={manualTzOffset}
                        onChange={(e) => {
                          onShowManualCoordsChange(true);
                          onManualTzOffsetChange(Number(e.target.value));
                        }}
                      />
                    </label>
                  </div>
                )}
              </details>
            </div>
          )}

          {statusMessage && (
            <p className="birth-profile-message" role="status">
              {statusMessage}
            </p>
          )}

          <footer className="birth-modal-actions">
            {secondaryActionLabel && onSecondaryAction && (
              <button
                type="button"
                className="birth-save-button"
                onClick={onSecondaryAction}
              >
                {secondaryActionLabel}
              </button>
            )}
            <button
              type="button"
              className="birth-apply-button"
              onClick={onPrimaryAction}
            >
              {primaryActionLabel}
            </button>
          </footer>
        </section>
      </div>

      <CategoryManagerModal
        isOpen={isCategoryManagerOpen}
        title="Manage Profile Categories"
        items={categories}
        protectedValue="other"
        protectedValues={["other", "marriage", "family"]}
        protectedLabel="Other"
        onClose={() => setIsCategoryManagerOpen(false)}
        onSave={handleSaveCategories}
        onResetDefaults={() => DEFAULT_PROFILE_CATEGORIES}
      />
    </>
  );
}
