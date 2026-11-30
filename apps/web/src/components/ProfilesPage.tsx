import { useState, useMemo, useEffect, useRef } from "react";
import {
  readBirthProfiles,
  saveBirthProfile,
  deleteBirthProfile,
  exportBirthProfilesJson,
  importBirthProfilesJson,
  displayBirthDate,
  calculateAge,
  computeProfileAstroSummary,
  PROFILES_CHANGE_EVENT,
  CATEGORY_DEFINITIONS,
  type BirthProfile,
  type ProfileCategory,
} from "../lib/profiles";
import { getAllCities, cityByKey, type City } from "../engine/cities";
import { readAppSettings } from "../lib/settings";
import { CLOUD_SYNC_CHANGE_EVENT, getCloudSyncStatus, syncWithGoogleDrive, type CloudSyncStatus } from "../lib/googleDriveSync";
import MapLocationModal from "./MapLocationModal";
import { type AppPageId, SunIcon, MarriageIcon } from "./Sidebar";
import "../styles/profiles.css";

interface ProfilesPageProps {
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSidebar?: () => void;
  onNavigatePage: (pageId: AppPageId) => void;
}

export default function ProfilesPage({
  theme = "light",
  onNavigatePage,
}: ProfilesPageProps) {
  const [profiles, setProfiles] = useState<BirthProfile[]>(readBirthProfiles);
  const [cloudSync, setCloudSync] = useState<CloudSyncStatus>(() => getCloudSyncStatus());

  useEffect(() => {
    const refresh = () => setCloudSync(getCloudSyncStatus());
    window.addEventListener(CLOUD_SYNC_CHANGE_EVENT, refresh);
    return () => window.removeEventListener(CLOUD_SYNC_CHANGE_EVENT, refresh);
  }, []);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<ProfileCategory | "all">("all");
  const [genderFilter, setGenderFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"recent" | "name" | "birth_asc" | "birth_desc">("recent");

  // Add / Edit Modal state
  const [isAddEditModalOpen, setIsAddEditModalOpen] = useState(false);
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);

  // Form State
  const [formName, setFormName] = useState("");
  const [formGender, setFormGender] = useState("Male");
  const [formCategory, setFormCategory] = useState<ProfileCategory>("family");
  const [formDate, setFormDate] = useState("");
  const [formTime, setFormTime] = useState("12:00:00");
  const [formCityKey, setFormCityKey] = useState("hyderabad");
  const [formManualCoords, setFormManualCoords] = useState(false);
  const [formPlaceName, setFormPlaceName] = useState("");
  const [formLatitude, setFormLatitude] = useState(17.385);
  const [formLongitude, setFormLongitude] = useState(78.4867);
  const [formTzOffset, setFormTzOffset] = useState(5.5);
  const [formNotes, setFormNotes] = useState("");

  // Map Modal
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);

  // Import Modal state
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isSyncInfoModalOpen, setIsSyncInfoModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState("");
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  // Sync when profiles change
  useEffect(() => {
    const handleUpdate = () => {
      setProfiles(readBirthProfiles());
    };
    window.addEventListener(PROFILES_CHANGE_EVENT, handleUpdate);
    return () => window.removeEventListener(PROFILES_CHANGE_EVENT, handleUpdate);
  }, []);

  const allCitiesList = useMemo(() => getAllCities(), []);

  const currentSelectedCity = useMemo(() => {
    try {
      return cityByKey(formCityKey);
    } catch {
      return allCitiesList[0] || {
        key: "hyderabad",
        name: "Hyderabad",
        telugu: "హైదరాబాద్",
        latitude: 17.385,
        longitude: 78.4867,
        altitude: 505,
        timeZone: "Asia/Kolkata",
      };
    }
  }, [formCityKey, allCitiesList]);

  // Filter and sort profiles
  const filteredProfiles = useMemo(() => {
    let result = profiles.filter((p) => {
      // Category filter
      if (categoryFilter !== "all" && p.category !== categoryFilter) {
        return false;
      }
      // Gender filter
      if (genderFilter !== "all" && p.gender !== genderFilter) {
        return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(query);
        const matchesPlace = (p.placeName || p.cityKey).toLowerCase().includes(query);
        const matchesNotes = (p.notes || "").toLowerCase().includes(query);
        if (!matchesName && !matchesPlace && !matchesNotes) {
          return false;
        }
      }
      return true;
    });

    // Sort
    result.sort((a, b) => {
      if (sortBy === "name") {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === "birth_asc") {
        return (a.date || "").localeCompare(b.date || "");
      }
      if (sortBy === "birth_desc") {
        return (b.date || "").localeCompare(a.date || "");
      }
      // Default: recent
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

    return result;
  }, [profiles, categoryFilter, genderFilter, searchQuery, sortBy]);

  // Open Form to Add New Profile
  const handleAddNew = () => {
    const today = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const dStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

    setEditingProfileId(null);
    setFormName("");
    setFormGender("Male");
    setFormCategory("family");
    setFormDate(dStr);
    setFormTime("12:00:00");
    const defaultCity = readAppSettings().defaultCityKey || "hyderabad";
    setFormCityKey(defaultCity);
    setFormManualCoords(false);
    setFormPlaceName("");
    setFormLatitude(17.385);
    setFormLongitude(78.4867);
    setFormTzOffset(5.5);
    setFormNotes("");
    setIsAddEditModalOpen(true);
  };

  // Open Form to Edit Profile
  const handleEdit = (profile: BirthProfile) => {
    setEditingProfileId(profile.id);
    setFormName(profile.name);
    setFormGender(profile.gender === "Female" ? "Female" : "Male");
    setFormCategory(profile.category || "family");
    setFormDate(profile.date);
    setFormTime(profile.time || "12:00:00");
    setFormCityKey(profile.cityKey || "hyderabad");
    setFormManualCoords(Boolean(profile.manualCoords));
    setFormPlaceName(profile.placeName || "");
    setFormLatitude(profile.latitude ?? 17.385);
    setFormLongitude(profile.longitude ?? 78.4867);
    setFormTzOffset(profile.timezoneOffset ?? 5.5);
    setFormNotes(profile.notes || "");
    setIsAddEditModalOpen(true);
  };

  // Save Profile from Form
  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      alert("Please enter a name.");
      return;
    }
    if (!formDate) {
      alert("Please enter birth date.");
      return;
    }

    const profileId =
      editingProfileId ||
      `profile_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    const profileToSave: BirthProfile = {
      id: profileId,
      name: formName.trim(),
      gender: formGender === "Female" ? "Female" : "Male",
      category: formCategory,
      date: formDate,
      time: formTime.length === 5 ? `${formTime}:00` : formTime,
      cityKey: formCityKey,
      manualCoords: formManualCoords,
      placeName: formPlaceName.trim(),
      latitude: formLatitude,
      longitude: formLongitude,
      timezoneOffset: formTzOffset,
      notes: formNotes.trim(),
    };

    saveBirthProfile(profileToSave);
    setIsAddEditModalOpen(false);
    showToast(
      editingProfileId
        ? `Profile "${formName}" updated.`
        : `Profile "${formName}" saved to Profile Book.`
    );
  };

  // Delete Profile
  const handleDelete = (profile: BirthProfile) => {
    if (window.confirm(`Are you sure you want to delete profile "${profile.name}"?`)) {
      deleteBirthProfile(profile.id);
      showToast(`Profile "${profile.name}" deleted.`);
    }
  };

  // Open in Jataka
  const handleOpenJataka = (profile: BirthProfile) => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("page", "jataka");
      url.searchParams.set("name", profile.name);
      url.searchParams.set("gender", profile.gender);
      url.searchParams.set("dob", profile.date);
      url.searchParams.set("tob", profile.time);
      url.searchParams.set("city", profile.cityKey);

      if (profile.manualCoords) {
        url.searchParams.set("manual", "1");
        url.searchParams.set("place", profile.placeName || "");
        url.searchParams.set("lat", String(profile.latitude ?? 17.385));
        url.searchParams.set("lon", String(profile.longitude ?? 78.4867));
        url.searchParams.set("tz", String(profile.timezoneOffset ?? 5.5));
      } else {
        url.searchParams.delete("manual");
        url.searchParams.delete("place");
        url.searchParams.delete("lat");
        url.searchParams.delete("lon");
        url.searchParams.delete("tz");
      }

      window.history.pushState({}, "", url.toString());
      onNavigatePage("jataka");
    } catch {
      onNavigatePage("jataka");
    }
  };

  // Match Button: Automatically decide Bride or Groom based on profile gender
  const handleMatchDirect = (profile: BirthProfile) => {
    try {
      const role: "bride" | "groom" = profile.gender === "Female" ? "bride" : "groom";
      const url = new URL(window.location.href);
      url.searchParams.set("page", "matching");

      const prefix = role === "bride" ? "b_" : "g_";
      url.searchParams.set(`${prefix}name`, profile.name);
      url.searchParams.set(`${prefix}dob`, profile.date);
      url.searchParams.set(`${prefix}tob`, profile.time);
      url.searchParams.set(`${prefix}city`, profile.cityKey);

      if (profile.manualCoords) {
        url.searchParams.set(`${prefix}place`, profile.placeName || "");
        url.searchParams.set(`${prefix}lat`, String(profile.latitude ?? 17.385));
        url.searchParams.set(`${prefix}lon`, String(profile.longitude ?? 78.4867));
        url.searchParams.set(`${prefix}tz`, String(profile.timezoneOffset ?? 5.5));
      }

      window.history.pushState({}, "", url.toString());
      onNavigatePage("matching");
    } catch {
      onNavigatePage("matching");
    }
  };

  // Export JSON
  const handleExportJson = () => {
    const jsonStr = exportBirthProfilesJson();
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ejataka-kundali-book-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${profiles.length} profiles to JSON.`);
  };

  // Import JSON file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setImportJsonText(text);
      setIsImportModalOpen(true);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  // Submit Import
  const handleConfirmImport = () => {
    if (!importJsonText.trim()) return;
    const res = importBirthProfilesJson(importJsonText, importMode);
    if (res.success) {
      setIsImportModalOpen(false);
      setImportJsonText("");
      showToast(`Successfully imported ${res.count} profiles.`);
    } else {
      alert(`Import Failed: ${res.error}`);
    }
  };

  // Stats calculation
  const stats = useMemo(() => {
    const counts: Record<string, number> = {
      total: profiles.length,
      family: 0,
      marriage: 0,
      clients: 0,
      friends: 0,
      other: 0,
    };
    for (const p of profiles) {
      const cat = p.category || "family";
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [profiles]);

  return (
    <div className={`profiles-page ${theme}`}>
      {/* Top Application Header - Clean brand bar without Hamburger or Dark/Light toggles */}
      <header className="profiles-top-nav">
        <div className="nav-brand">
          <div className="brand-logo-wrap">
            <img src="./logo.png" alt="e-Jataka Logo" className="brand-logo-img" />
          </div>
          <div>
            <h1>Profile Book</h1>
            <p>Saved Profiles Directory</p>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="profiles-main">
        {/* Stats bar */}
        <div className="profiles-stats-bar">
          <div className="profiles-stat-chip">
            <span>📖 Total Profiles:</span>
            <strong>{stats.total}</strong>
          </div>
          <div className="profiles-stat-chip">
            <span>👨‍👩‍👧‍👦 Family:</span>
            <strong>{stats.family}</strong>
          </div>
          <div className="profiles-stat-chip">
            <span>💍 Matchmaking:</span>
            <strong>{stats.marriage}</strong>
          </div>
          <div className="profiles-stat-chip">
            <span>💼 Clients:</span>
            <strong>{stats.clients}</strong>
          </div>
          <div className="profiles-stat-chip">
            <span>🤝 Friends:</span>
            <strong>{stats.friends}</strong>
          </div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            {cloudSync.connected ? (
              <button
                type="button"
                className="profiles-stat-chip"
                onClick={async () => {
                  const res = await syncWithGoogleDrive({ interactive: true });
                  showToast(res.ok ? `✓ ${res.message}` : res.message);
                }}
                style={{
                  cursor: "pointer",
                  border: "1px solid rgba(59, 130, 246, 0.35)",
                  background: "rgba(59, 130, 246, 0.08)",
                }}
                title="Click to sync profiles with Google Drive now"
              >
                <span>
                  {cloudSync.state === "syncing"
                    ? "🔄"
                    : cloudSync.state === "needs-reauth" || cloudSync.state === "error"
                      ? "⚠️"
                      : cloudSync.state === "offline"
                        ? "📴"
                        : "☁️"}
                </span>
                <strong>
                  {cloudSync.state === "syncing"
                    ? "Syncing…"
                    : cloudSync.state === "needs-reauth"
                      ? "Reconnect Drive"
                      : cloudSync.state === "offline"
                        ? "Offline"
                        : "Drive Synced"}
                </strong>
              </button>
            ) : (
              <button
                type="button"
                className="profiles-stat-chip"
                onClick={() => onNavigatePage("settings")}
                style={{
                  cursor: "pointer",
                  border: "1px solid rgba(148, 163, 184, 0.4)",
                }}
                title="Connect Google Drive in Settings → Backup"
              >
                <span>☁️</span>
                <strong>Cloud Sync: Off</strong>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsSyncInfoModalOpen(true)}
              aria-label="How Google Drive Sync works"
              title="How Google Drive Sync works"
              style={{
                width: "28px",
                height: "28px",
                borderRadius: "999px",
                border: "1px solid rgba(59, 130, 246, 0.4)",
                background: "rgba(59, 130, 246, 0.1)",
                color: "#2563eb",
                fontWeight: 700,
                fontSize: "0.85rem",
                fontFamily: "Georgia, serif",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              i
            </button>
          </div>
        </div>

        {/* Toolbar & Search */}
        <section className="profiles-toolbar-card" aria-label="Controls and filters">
          <div className="profiles-search-row">
            <div className="profiles-search-input-wrap">
              <span className="profiles-search-icon" aria-hidden="true">
                🔍
              </span>
              <input
                type="text"
                className="profiles-search-input"
                placeholder="Search by name, place, or notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search profiles"
              />
            </div>

            <div className="profiles-action-buttons">
              <button
                type="button"
                className="btn-add-profile"
                onClick={handleAddNew}
                title="Add a new birth profile"
              >
                <span>➕</span>
                <span>Add Profile</span>
              </button>

              <button
                type="button"
                className="btn-profile-secondary"
                onClick={handleExportJson}
                title="Export all profiles to JSON backup file"
              >
                <span>📥</span>
                <span>Export</span>
              </button>

              <button
                type="button"
                className="btn-profile-secondary"
                onClick={() => fileInputRef.current?.click()}
                title="Import profiles from JSON file"
              >
                <span>📤</span>
                <span>Import</span>
              </button>
              <input
                type="file"
                ref={fileInputRef}
                style={{ display: "none" }}
                accept=".json"
                onChange={handleFileUpload}
              />
            </div>
          </div>

          {/* Filters and Sort */}
          <div className="profiles-filters-row">
            <div className="profiles-category-pills">
              <button
                type="button"
                className={`category-pill-btn ${categoryFilter === "all" ? "active" : ""}`}
                onClick={() => setCategoryFilter("all")}
              >
                All ({profiles.length})
              </button>

              {(Object.keys(CATEGORY_DEFINITIONS) as ProfileCategory[]).map((cat) => {
                const info = CATEGORY_DEFINITIONS[cat];
                return (
                  <button
                    key={cat}
                    type="button"
                    className={`category-pill-btn ${categoryFilter === cat ? "active" : ""}`}
                    onClick={() => setCategoryFilter(cat)}
                  >
                    <span>{info.icon}</span>
                    <span>{info.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="profiles-sort-group">
              <label htmlFor="gender-filter">Gender:</label>
              <select
                id="gender-filter"
                className="profiles-sort-select"
                value={genderFilter}
                onChange={(e) => setGenderFilter(e.target.value)}
              >
                <option value="all">All Genders</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>

              <label htmlFor="sort-by">Sort:</label>
              <select
                id="sort-by"
                className="profiles-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
              >
                <option value="recent">Recently Added</option>
                <option value="name">Name (A-Z)</option>
                <option value="birth_asc">Age (Oldest First)</option>
                <option value="birth_desc">Age (Youngest First)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Profiles Grid or Empty State */}
        {filteredProfiles.length === 0 ? (
          <div className="profiles-empty-state">
            <div className="profiles-empty-icon" aria-hidden="true">
              📜
            </div>
            <h2 className="profiles-empty-title">
              {searchQuery || categoryFilter !== "all" || genderFilter !== "all"
                ? "No matching profiles found"
                : "Your Profile Book is Empty"}
            </h2>
            <p className="profiles-empty-desc">
              {searchQuery || categoryFilter !== "all" || genderFilter !== "all"
                ? "Try adjusting your search query or filters."
                : "Click 'Add Profile' to save birth details of your family, friends, or clients."}
            </p>
            {!searchQuery && categoryFilter === "all" && (
              <button
                type="button"
                className="btn-add-profile"
                onClick={handleAddNew}
                style={{ marginTop: "0.5rem" }}
              >
                <span>➕ Add First Profile</span>
              </button>
            )}
          </div>
        ) : (
          <div className="profiles-grid">
            {filteredProfiles.map((profile) => {
              const age = calculateAge(profile.date);
              const astro = computeProfileAstroSummary(profile);
              const catInfo =
                CATEGORY_DEFINITIONS[profile.category || "family"] ||
                CATEGORY_DEFINITIONS.other;
              const placeLabel = profile.manualCoords
                ? profile.placeName || "Custom Coordinates"
                : cityByKey(profile.cityKey).name;

              const isFemale = profile.gender === "Female";

              return (
                <article key={profile.id} className="profile-card">
                  <header className="profile-card-header">
                    <div className="profile-avatar-title">
                      <div
                        className={`profile-avatar-circle ${isFemale ? "female" : "male"}`}
                        title={profile.gender}
                      >
                        {isFemale ? "👩" : "👨"}
                      </div>
                      <div className="profile-name-group">
                        <h3 className="profile-name-text">{profile.name}</h3>
                        <div className="profile-tags-row">
                          <span
                            className="profile-category-badge"
                            style={{
                              backgroundColor: `${catInfo.color}15`,
                              color: catInfo.color,
                            }}
                          >
                            {catInfo.icon} {catInfo.label}
                          </span>
                          {age !== null && (
                            <span className="profile-age-badge">{age} yrs</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "0.25rem" }}>
                      <button
                        type="button"
                        className="btn-card-icon-action"
                        onClick={() => handleEdit(profile)}
                        title="Edit profile"
                        aria-label={`Edit ${profile.name}`}
                      >
                        ✏️
                      </button>
                      <button
                        type="button"
                        className="btn-card-icon-action delete"
                        onClick={() => handleDelete(profile)}
                        title="Delete profile"
                        aria-label={`Delete ${profile.name}`}
                      >
                        🗑️
                      </button>
                    </div>
                  </header>

                  <div className="profile-card-details">
                    <div className="profile-detail-line">
                      <span className="profile-detail-icon">📅</span>
                      <span>
                        <strong>{displayBirthDate(profile.date)}</strong> at{" "}
                        {profile.time.slice(0, 5)}
                      </span>
                    </div>

                    <div className="profile-detail-line">
                      <span className="profile-detail-icon">📍</span>
                      <span title={placeLabel}>{placeLabel}</span>
                    </div>
                  </div>

                  {/* Astro Badge (Moon Rashi & Nakshatra) */}
                  {astro && (
                    <div className="profile-astro-card-badge" title="Moon Sign & Nakshatra">
                      <span className="astro-badge-moon">
                        <span>🌙</span>
                        <span>{astro.rashiName}</span>
                      </span>
                      <span className="astro-badge-nak">
                        {astro.nakshatraName} - {astro.pada}
                      </span>
                    </div>
                  )}

                  {/* Personal notes if present */}
                  {profile.notes && (
                    <div className="profile-notes-box" title={profile.notes}>
                      "{profile.notes}"
                    </div>
                  )}

                  {/* Actions Footer */}
                  <footer className="profile-card-footer">
                    <button
                      type="button"
                      className="btn-open-jataka"
                      onClick={() => handleOpenJataka(profile)}
                      title="Open full horoscope chart for this person"
                    >
                      <SunIcon />
                      <span>View Jataka</span>
                    </button>

                    <button
                      type="button"
                      className="btn-use-matchmaking"
                      onClick={() => handleMatchDirect(profile)}
                      title={`Match as ${isFemale ? "Bride" : "Groom"} in Marriage Matching`}
                    >
                      <MarriageIcon />
                      <span>Match ({isFemale ? "Bride" : "Groom"})</span>
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Add / Edit Profile Modal - Pure English */}
      {isAddEditModalOpen && (
        <div className="profile-modal-backdrop" role="dialog" aria-modal="true">
          <div className="profile-modal-window">
            <header className="profile-modal-header">
              <h2 className="profile-modal-title">
                {editingProfileId ? "Edit Profile" : "Add New Profile"}
              </h2>
              <button
                type="button"
                className="btn-modal-close"
                onClick={() => setIsAddEditModalOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </header>

            <form onSubmit={handleSaveForm}>
              <div className="profile-modal-body">
                <div className="profile-form-grid">
                  <div className="profile-form-field full">
                    <label htmlFor="p-name">Full Name *</label>
                    <input
                      id="p-name"
                      type="text"
                      className="profile-form-input"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="e.g. Srikanth, Lakshmi..."
                      required
                    />
                  </div>

                  <div className="profile-form-field">
                    <label htmlFor="p-gender">Gender</label>
                    <select
                      id="p-gender"
                      className="profile-form-select"
                      value={formGender}
                      onChange={(e) => setFormGender(e.target.value)}
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  </div>

                  <div className="profile-form-field">
                    <label htmlFor="p-category">Category</label>
                    <select
                      id="p-category"
                      className="profile-form-select"
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value as ProfileCategory)}
                    >
                      <option value="family">👨‍👩‍👧‍👦 Family</option>
                      <option value="marriage">💍 Matchmaking</option>
                      <option value="clients">💼 Clients</option>
                      <option value="friends">🤝 Friends</option>
                      <option value="other">🏷️ Other</option>
                    </select>
                  </div>

                  <div className="profile-form-field">
                    <label htmlFor="p-date">Birth Date *</label>
                    <input
                      id="p-date"
                      type="date"
                      className="profile-form-input"
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      required
                    />
                  </div>

                  <div className="profile-form-field">
                    <label htmlFor="p-time">Birth Time *</label>
                    <input
                      id="p-time"
                      type="time"
                      step="1"
                      className="profile-form-input"
                      value={formTime}
                      onChange={(e) => setFormTime(e.target.value)}
                      required
                    />
                  </div>

                  <div className="profile-form-field full">
                    <label htmlFor="p-place">Place of Birth</label>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <select
                        id="p-place"
                        className="profile-form-select"
                        value={formCityKey}
                        onChange={(e) => setFormCityKey(e.target.value)}
                        disabled={formManualCoords}
                        style={{ flex: 1 }}
                      >
                        {allCitiesList.map((c) => (
                          <option key={c.key} value={c.key}>
                            {c.name} {c.isCustom ? "(Custom)" : ""}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn-profile-secondary"
                        onClick={() => setIsMapModalOpen(true)}
                        title="Pick place from map or search coordinates"
                      >
                        📍 Map
                      </button>
                    </div>
                  </div>

                  {/* Manual coordinates accordion */}
                  <div className="profile-form-field full">
                    <details open={formManualCoords}>
                      <summary
                        onClick={(e) => {
                          e.preventDefault();
                          setFormManualCoords((prev) => !prev);
                        }}
                        style={{ cursor: "pointer", fontSize: "0.85rem", fontWeight: 600, color: "var(--jk-accent)" }}
                      >
                        {formManualCoords ? "▼ Custom Coordinates (Enabled)" : "► Custom Coordinates (Optional)"}
                      </summary>
                      {formManualCoords && (
                        <div
                          style={{
                            marginTop: "0.75rem",
                            display: "grid",
                            gridTemplateColumns: "repeat(2, 1fr)",
                            gap: "0.65rem",
                            background: "var(--jk-bg-subtle)",
                            padding: "0.85rem",
                            borderRadius: "10px",
                          }}
                        >
                          <div className="profile-form-field full">
                            <label>Place Name</label>
                            <input
                              type="text"
                              className="profile-form-input"
                              value={formPlaceName}
                              onChange={(e) => setFormPlaceName(e.target.value)}
                              placeholder="City / Village name"
                            />
                          </div>
                          <div className="profile-form-field">
                            <label>Latitude (°)</label>
                            <input
                              type="number"
                              step="0.0001"
                              className="profile-form-input"
                              value={formLatitude}
                              onChange={(e) => setFormLatitude(Number(e.target.value))}
                            />
                          </div>
                          <div className="profile-form-field">
                            <label>Longitude (°)</label>
                            <input
                              type="number"
                              step="0.0001"
                              className="profile-form-input"
                              value={formLongitude}
                              onChange={(e) => setFormLongitude(Number(e.target.value))}
                            />
                          </div>
                          <div className="profile-form-field full">
                            <label>Timezone Offset (UTC Hours, e.g. 5.5 for IST)</label>
                            <input
                              type="number"
                              step="0.25"
                              className="profile-form-input"
                              value={formTzOffset}
                              onChange={(e) => setFormTzOffset(Number(e.target.value))}
                            />
                          </div>
                        </div>
                      )}
                    </details>
                  </div>

                  <div className="profile-form-field full">
                    <label htmlFor="p-notes">Personal Notes</label>
                    <textarea
                      id="p-notes"
                      className="profile-form-textarea"
                      placeholder="e.g. Relationship, career notes, consultation remarks..."
                      value={formNotes}
                      onChange={(e) => setFormNotes(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <footer className="profile-modal-footer">
                <button
                  type="button"
                  className="btn-profile-secondary"
                  onClick={() => setIsAddEditModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-add-profile">
                  💾 {editingProfileId ? "Update Profile" : "Save Profile"}
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}

      {/* Map Location Modal */}
      {isMapModalOpen && (
        <MapLocationModal
          isOpen={isMapModalOpen}
          onClose={() => setIsMapModalOpen(false)}
          currentCity={currentSelectedCity}
          onSelectCity={(cityKey: string) => {
            setFormCityKey(cityKey);
            try {
              const c = cityByKey(cityKey);
              if (c) {
                setFormPlaceName(c.name);
                setFormLatitude(c.latitude);
                setFormLongitude(c.longitude);
              }
            } catch { }
            setFormManualCoords(false);
            setIsMapModalOpen(false);
          }}
        />
      )}

      {/* Import Modal - Pure English */}
      {isImportModalOpen && (
        <div className="profile-modal-backdrop" role="dialog" aria-modal="true">
          <div className="profile-modal-window">
            <header className="profile-modal-header">
              <h2 className="profile-modal-title">Import Profiles</h2>
              <button
                type="button"
                className="btn-modal-close"
                onClick={() => setIsImportModalOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </header>

            <div className="profile-modal-body">
              <p style={{ fontSize: "0.85rem", color: "var(--jk-text-secondary)", margin: 0 }}>
                Paste JSON data or confirm the uploaded backup file to import saved profiles.
              </p>

              <textarea
                className="profile-form-textarea"
                style={{ minHeight: "150px", fontFamily: "monospace", fontSize: "0.8rem" }}
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder="[ { name: '...', date: '...', time: '...' } ]"
              />

              <div style={{ display: "flex", gap: "1rem", marginTop: "0.5rem" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.85rem", cursor: "pointer" }}>
                  <input
                    type="radio"
                    name="import-mode"
                    checked={importMode === "merge"}
                    onChange={() => setImportMode("merge")}
                  />
                  <span>Merge with existing profiles</span>
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.85rem", cursor: "pointer" }}>
                  <input
                    type="radio"
                    name="import-mode"
                    checked={importMode === "replace"}
                    onChange={() => setImportMode("replace")}
                  />
                  <span>Replace all profiles</span>
                </label>
              </div>
            </div>

            <footer className="profile-modal-footer">
              <button
                type="button"
                className="btn-profile-secondary"
                onClick={() => setIsImportModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-add-profile"
                onClick={handleConfirmImport}
              >
                Import Profiles
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Google Drive Sync Info Modal */}
      {isSyncInfoModalOpen && (
        <div
          className="profile-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sync-info-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsSyncInfoModalOpen(false);
          }}
        >
          <div className="profile-modal-window" style={{ maxWidth: "520px" }}>
            <header className="profile-modal-header">
              <h2 id="sync-info-modal-title" className="profile-modal-title">
                ☁️ How Google Drive Sync Works
              </h2>
              <button
                type="button"
                className="btn-modal-close"
                onClick={() => setIsSyncInfoModalOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </header>

            <div className="profile-modal-body" style={{ display: "flex", flexDirection: "column", gap: "12px", fontSize: "0.9rem", lineHeight: 1.55 }}>
              <p style={{ margin: 0 }}>
                <strong>e-Jataka</strong> works <strong>100% offline</strong> on your device and optionally syncs your data across your Phone, Laptop, and Mac using your own Google Drive.
              </p>

              <ul style={{ margin: 0, paddingLeft: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
                <li>
                  <strong>Private App Folder (<code>appDataFolder</code>):</strong> Your backup is stored in a hidden app-only folder in your personal Google Drive. It will not clutter your Drive, and e-Jataka cannot see any of your other Drive files.
                </li>
                <li>
                  <strong>Zero Server &amp; Full Privacy:</strong> Data moves directly between your browser and your Google Drive — no third-party server ever receives or stores your birth profiles.
                </li>
                <li>
                  <strong>Smart Two-Way Merge:</strong> Edits and deletions made on any device are merged automatically using timestamps without overwriting newer changes on another device.
                </li>
                <li>
                  <strong>Safe Reinstall / New Device:</strong> If you clear browser data, uninstall the app, or switch to a new phone, simply sign in with the same Google account in <strong>Settings → Backup</strong> to restore all your profiles, Matrimony Books, notes, and settings.
                </li>
              </ul>

              {cloudSync.connected && (
                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: "8px",
                    background: "rgba(59, 130, 246, 0.08)",
                    border: "1px solid rgba(59, 130, 246, 0.25)",
                    fontSize: "0.84rem",
                  }}
                >
                  <strong>Connected Account:</strong> {cloudSync.email || "Google Drive"}
                  {cloudSync.lastSyncedAt && (
                    <div>Last synced: {new Date(cloudSync.lastSyncedAt).toLocaleString()}</div>
                  )}
                </div>
              )}
            </div>

            <footer className="profile-modal-footer">
              {!cloudSync.connected ? (
                <button
                  type="button"
                  className="btn-add-profile"
                  onClick={() => {
                    setIsSyncInfoModalOpen(false);
                    onNavigatePage("settings");
                  }}
                >
                  Open Settings → Backup
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-add-profile"
                  onClick={async () => {
                    setIsSyncInfoModalOpen(false);
                    const res = await syncWithGoogleDrive({ interactive: true });
                    showToast(res.ok ? `✓ ${res.message}` : res.message);
                  }}
                >
                  Sync Now
                </button>
              )}
              <button
                type="button"
                className="btn-profile-secondary"
                onClick={() => setIsSyncInfoModalOpen(false)}
              >
                Close
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="profiles-toast" role="status">
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
