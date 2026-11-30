import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { cityByKey, getAllCities } from "../engine/cities";
import MapLocationModal from "./MapLocationModal";
import GotraAutocomplete from "./GotraAutocomplete";
import {
  evaluateGotraPravaraMatch,
  getGotraMap,
  type GotraMatchEvaluation,
} from "../lib/gotra";
import {
  applyFullMatchUrlParams,
  buildCompatibilityReportWhatsAppMessage,
  buildIntroWhatsAppMessage,
  buildMatchingPrintData,
  buildMatchSummaryWhatsAppMessage,
  buildPrimaryHoroscopeWhatsAppMessage,
  buildWhatsAppUrl,
  computeEntryMatchSummary,
  computePrimaryQuickDetails,
  deleteMatrimonyBook,
  exportMatrimonyBookJson,
  generateMatrimonyId,
  getEntryWhatsAppPhone,
  importMatrimonyBookJson,
  MATCH_STATUS_LIST,
  MATCH_STATUS_MAP,
  MATRIMONY_BOOKS_CHANGE_EVENT,
  normalizePhoneForTel,
  readMatrimonyBooks,
  upsertMatrimonyBook,
  type MatchStatus,
  type MatrimonyBook,
  type MatrimonyBookMatchSummary,
  type MatrimonyEntry,
} from "../lib/matrimonyBook";
import {
  calculateAge,
  computeProfileAstroSummary,
  displayBirthDate,
  PROFILES_CHANGE_EVENT,
  readBirthProfiles,
  saveBirthProfile,
  type BirthProfile,
} from "../lib/profiles";
import { readAppSettings } from "../lib/settings";
import type { AppPageId } from "./Sidebar";
import "../styles/matrimonyBook.css";

const MatchingPrintModal = lazy(() => import("./MatchingPrintModal"));

type WaTemplateMode = "empty" | "intro" | "summary" | "report" | "horoscope";

interface MatrimonyBookPageProps {
  theme: "light" | "dark";
  onToggleTheme?: () => void;
  onOpenSidebar: () => void;
  onNavigatePage: (page: AppPageId) => void;
}

interface EntryFormState {
  id?: string;
  profileId?: string;
  name: string;
  date: string;
  time: string;
  cityKey: string;
  manualCoords?: boolean;
  placeName?: string;
  latitude?: number;
  longitude?: number;
  timezoneOffset?: number;
  gotram: string;
  gotraId?: string;
  educationOrJob: string;
  location: string;
  phone: string;
  whatsappSameAsPhone: boolean;
  whatsappNumber: string;
  contactPerson: string;
  sourceCenter: string;
  referenceId: string;
  status: MatchStatus;
  parentNotes: string;
  astrologerRemarks: string;
}

function createEmptyEntryForm(defaultCityKey: string): EntryFormState {
  return {
    name: "",
    date: "1998-01-01",
    time: "10:00",
    cityKey: defaultCityKey,
    gotram: "",
    educationOrJob: "",
    location: "",
    phone: "",
    whatsappSameAsPhone: true,
    whatsappNumber: "",
    contactPerson: "",
    sourceCenter: "",
    referenceId: "",
    status: "new",
    parentNotes: "",
    astrologerRemarks: "",
  };
}

function entryToForm(entry: MatrimonyEntry): EntryFormState {
  return {
    id: entry.id,
    profileId: entry.profileId,
    name: entry.birth.name,
    date: entry.birth.date,
    time: entry.birth.time,
    cityKey: entry.birth.cityKey,
    manualCoords: entry.birth.manualCoords,
    placeName: entry.birth.placeName,
    latitude: entry.birth.latitude,
    longitude: entry.birth.longitude,
    timezoneOffset: entry.birth.timezoneOffset,
    gotram: entry.gotram ?? "",
    gotraId: entry.gotraId,
    educationOrJob: entry.educationOrJob ?? "",
    location: entry.location ?? "",
    phone: entry.contact.phone ?? "",
    whatsappSameAsPhone: entry.contact.whatsappSameAsPhone !== false,
    whatsappNumber: entry.contact.whatsappNumber ?? "",
    contactPerson: entry.contact.contactPerson ?? "",
    sourceCenter: entry.contact.sourceCenter ?? "",
    referenceId: entry.contact.referenceId ?? "",
    status: entry.status,
    parentNotes: entry.parentNotes ?? "",
    astrologerRemarks: entry.astrologerRemarks ?? "",
  };
}

function getScoreBadgeClass(score: number): string {
  if (score >= 24) return "mbook-score-high";
  if (score >= 18) return "mbook-score-mid";
  return "mbook-score-low";
}

export default function MatrimonyBookPage({
  onOpenSidebar: _onOpenSidebar,
  onNavigatePage,
}: MatrimonyBookPageProps) {
  const [cityRefreshTick, setCityRefreshTick] = useState(0);
  const allCities = useMemo(() => {
    void cityRefreshTick;
    return getAllCities();
  }, [cityRefreshTick]);
  const defaultCityKey = allCities[0]?.key ?? "hyderabad";

  const [books, setBooks] = useState<MatrimonyBook[]>(() => readMatrimonyBooks());
  const [profiles, setProfiles] = useState<BirthProfile[]>(() => readBirthProfiles());
  const [activeBookId, setActiveBookId] = useState<string>(() => readMatrimonyBooks()[0]?.id ?? "");
  const [selectedEntryId, setSelectedEntryId] = useState<string>("");
  const [mobileExpandedId, setMobileExpandedId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | MatchStatus>("all");
  const [sortBy, setSortBy] = useState<"score" | "recent" | "status">("score");

  // Book modal state
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [newBookTitle, setNewBookTitle] = useState("");
  const [newBookPrimaryId, setNewBookPrimaryId] = useState("");
  const [newBookCountryCode, setNewBookCountryCode] = useState("91");

  // Entry modal state
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);
  const [selectedSavedProfileId, setSelectedSavedProfileId] = useState("");
  const [entryForm, setEntryForm] = useState<EntryFormState>(() =>
    createEmptyEntryForm(defaultCityKey),
  );

  // Detail note feedback & WhatsApp template selector
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);
  const [waTemplateMode, setWaTemplateMode] = useState<WaTemplateMode>("intro");
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onBooksChange = () => setBooks(readMatrimonyBooks());
    const onProfilesChange = () => setProfiles(readBirthProfiles());
    window.addEventListener(MATRIMONY_BOOKS_CHANGE_EVENT, onBooksChange);
    window.addEventListener(PROFILES_CHANGE_EVENT, onProfilesChange);
    return () => {
      window.removeEventListener(MATRIMONY_BOOKS_CHANGE_EVENT, onBooksChange);
      window.removeEventListener(PROFILES_CHANGE_EVENT, onProfilesChange);
    };
  }, []);

  const activeBook = useMemo(
    () => books.find((b) => b.id === activeBookId) ?? books[0] ?? null,
    [books, activeBookId],
  );

  useEffect(() => {
    if (activeBook && activeBook.id !== activeBookId) {
      setActiveBookId(activeBook.id);
    }
  }, [activeBook, activeBookId]);

  const primaryProfile = useMemo(
    () => profiles.find((p) => p.id === activeBook?.primaryProfileId) ?? null,
    [profiles, activeBook],
  );

  const primaryAstro = useMemo(
    () => (primaryProfile ? computeProfileAstroSummary(primaryProfile) : null),
    [primaryProfile],
  );
  const primaryQuick = useMemo(
    () => computePrimaryQuickDetails(primaryProfile),
    [primaryProfile],
  );

  // Compute match summaries for all entries in the active book (cached by birth details)
  const summaryCacheRef = useRef<Map<string, MatrimonyBookMatchSummary | null>>(new Map());
  const entrySummaries = useMemo(() => {
    const map = new Map<string, MatrimonyBookMatchSummary | null>();
    if (!activeBook) return map;
    const ayanamsha = readAppSettings().ayanamsha;
    const pKey = primaryProfile
      ? `${primaryProfile.id}|${primaryProfile.date}|${primaryProfile.time}|${primaryProfile.cityKey}|${primaryProfile.gender}|${primaryProfile.latitude ?? ""}|${primaryProfile.longitude ?? ""}`
      : "none";

    for (const entry of activeBook.entries) {
      const eKey = `${entry.birth.date}|${entry.birth.time}|${entry.birth.cityKey}|${entry.birth.gender}|${entry.birth.latitude ?? ""}|${entry.birth.longitude ?? ""}|${ayanamsha}`;
      const cacheKey = `${pKey}::${eKey}`;
      if (summaryCacheRef.current.has(cacheKey)) {
        map.set(entry.id, summaryCacheRef.current.get(cacheKey) ?? null);
      } else {
        const computed = computeEntryMatchSummary(primaryProfile, entry.birth);
        summaryCacheRef.current.set(cacheKey, computed);
        map.set(entry.id, computed);
      }
    }
    return map;
  }, [activeBook, primaryProfile]);

  const entryGotraMatches = useMemo(() => {
    const map = new Map<string, GotraMatchEvaluation | null>();
    if (!activeBook) return map;
    for (const entry of activeBook.entries) {
      map.set(
        entry.id,
        evaluateGotraPravaraMatch(
          activeBook.primaryGotraId,
          activeBook.primaryGotram,
          entry.gotraId,
          entry.gotram,
        ),
      );
    }
    return map;
  }, [activeBook]);

  const statusCounts = useMemo(() => {
    const counts: Record<MatchStatus, number> = {
      new: 0,
      shortlisted: 0,
      astrologer_checked: 0,
      family_spoken: 0,
      on_hold: 0,
      rejected: 0,
    };
    if (!activeBook) return counts;
    for (const entry of activeBook.entries) {
      counts[entry.status] = (counts[entry.status] ?? 0) + 1;
    }
    return counts;
  }, [activeBook]);

  const filteredEntries = useMemo(() => {
    if (!activeBook) return [];
    const q = searchQuery.trim().toLowerCase();
    const list = activeBook.entries.filter((entry) => {
      if (statusFilter !== "all" && entry.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        entry.birth.name,
        entry.gotram,
        entry.location,
        entry.educationOrJob,
        entry.contact.phone,
        entry.contact.sourceCenter,
        entry.contact.contactPerson,
        entry.contact.referenceId,
        entry.parentNotes,
        entry.astrologerRemarks,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === "score") {
        const scoreA = entrySummaries.get(a.id)?.ashtakuta.totalScore ?? -1;
        const scoreB = entrySummaries.get(b.id)?.ashtakuta.totalScore ?? -1;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return b.updatedAt - a.updatedAt;
      }
      if (sortBy === "status") {
        return a.status.localeCompare(b.status) || b.updatedAt - a.updatedAt;
      }
      return b.createdAt - a.createdAt;
    });
    return sorted;
  }, [activeBook, searchQuery, statusFilter, sortBy, entrySummaries]);

  const selectedEntry = useMemo(
    () =>
      filteredEntries.find((e) => e.id === selectedEntryId) ??
      filteredEntries[0] ??
      null,
    [filteredEntries, selectedEntryId],
  );

  const compareEntries = useMemo(() => {
    if (!activeBook) return [];
    return activeBook.entries.filter((e) => compareIds.includes(e.id));
  }, [activeBook, compareIds]);

  const toggleCompareEntry = (entryId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(entryId)) return prev.filter((id) => id !== entryId);
      if (prev.length >= 3) return prev;
      return [...prev, entryId];
    });
  };

  const selectedSummary = selectedEntry
    ? entrySummaries.get(selectedEntry.id) ?? null
    : null;
  const selectedGotraMatch = selectedEntry
    ? entryGotraMatches.get(selectedEntry.id) ?? null
    : null;

  // Handlers
  const handleOpenNewBookModal = () => {
    setNewBookTitle("");
    setNewBookPrimaryId(profiles[0]?.id ?? "");
    setNewBookCountryCode("91");
    setIsBookModalOpen(true);
  };

  const handleCreateBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBookTitle.trim() || !newBookPrimaryId) return;
    const now = Date.now();
    const created: MatrimonyBook = {
      id: generateMatrimonyId("mbook"),
      title: newBookTitle.trim(),
      primaryProfileId: newBookPrimaryId,
      defaultCountryCode: newBookCountryCode.replace(/\D/g, "") || "91",
      entries: [],
      createdAt: now,
      updatedAt: now,
    };
    const next = upsertMatrimonyBook(created);
    setBooks(next);
    setActiveBookId(created.id);
    setSelectedEntryId("");
    setIsBookModalOpen(false);
  };

  const handleDeleteActiveBook = () => {
    if (!activeBook) return;
    if (!window.confirm(`Delete "${activeBook.title}" and all its entries?`)) {
      return;
    }
    const next = deleteMatrimonyBook(activeBook.id);
    setBooks(next);
    setActiveBookId(next[0]?.id ?? "");
    setSelectedEntryId("");
  };

  const handleChangePrimaryProfile = (newProfileId: string) => {
    if (!activeBook) return;
    const next = upsertMatrimonyBook({
      ...activeBook,
      primaryProfileId: newProfileId,
    });
    setBooks(next);
  };

  const handleUpdatePrimaryGotram = (gotram: string, gotraId?: string) => {
    if (!activeBook) return;
    const next = upsertMatrimonyBook({
      ...activeBook,
      primaryGotram: gotram,
      primaryGotraId: gotraId,
    });
    setBooks(next);
  };

  const defaultMatchGender =
    primaryProfile?.gender.toLowerCase() === "female" ? "Male" : "Female";

  const availableMatchProfiles = useMemo(() => {
    const filtered = profiles.filter((p) => p.id !== primaryProfile?.id);
    return filtered.sort((a, b) => {
      const aOpp = a.gender.toLowerCase() === defaultMatchGender.toLowerCase() ? 0 : 1;
      const bOpp = b.gender.toLowerCase() === defaultMatchGender.toLowerCase() ? 0 : 1;
      if (aOpp !== bOpp) return aOpp - bOpp;
      return a.name.localeCompare(b.name);
    });
  }, [profiles, primaryProfile?.id, defaultMatchGender]);

  const handleOpenAddEntry = () => {
    setSelectedSavedProfileId("");
    setEntryForm(createEmptyEntryForm(defaultCityKey));
    setIsEntryModalOpen(true);
  };

  const handleOpenEditEntry = (entry: MatrimonyEntry) => {
    setSelectedSavedProfileId(entry.profileId ?? "");
    setEntryForm(entryToForm(entry));
    setIsEntryModalOpen(true);
  };

  const handlePickSavedProfile = (profileId: string) => {
    setSelectedSavedProfileId(profileId);
    if (!profileId) return;
    const picked = profiles.find((p) => p.id === profileId);
    if (!picked) return;
    setEntryForm((prev) => ({
      ...prev,
      profileId: picked.id,
      name: picked.name,
      date: picked.date,
      time: picked.time,
      cityKey: picked.cityKey,
      manualCoords: picked.manualCoords,
      placeName: picked.placeName,
      latitude: picked.latitude,
      longitude: picked.longitude,
      timezoneOffset: picked.timezoneOffset,
    }));
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBook || !entryForm.name.trim()) return;
    const now = Date.now();
    const existing = entryForm.id
      ? activeBook.entries.find((item) => item.id === entryForm.id)
      : undefined;

    const entryData: MatrimonyEntry = {
      id: existing?.id ?? generateMatrimonyId("mentry"),
      profileId: entryForm.profileId ?? existing?.profileId,
      birth: {
        name: entryForm.name.trim(),
        gender: defaultMatchGender,
        date: entryForm.date,
        time: entryForm.time,
        cityKey: entryForm.cityKey,
        manualCoords: entryForm.manualCoords,
        placeName: entryForm.placeName,
        latitude: entryForm.latitude,
        longitude: entryForm.longitude,
        timezoneOffset: entryForm.timezoneOffset,
        category: "marriage",
      },
      gotram: entryForm.gotram.trim() || undefined,
      gotraId: entryForm.gotraId,
      educationOrJob: entryForm.educationOrJob.trim() || undefined,
      location: entryForm.location.trim() || undefined,
      contact: {
        phone: entryForm.phone.trim(),
        whatsappSameAsPhone: entryForm.whatsappSameAsPhone,
        whatsappNumber: entryForm.whatsappSameAsPhone
          ? undefined
          : entryForm.whatsappNumber.trim() || undefined,
        contactPerson: entryForm.contactPerson.trim() || undefined,
        sourceCenter: entryForm.sourceCenter.trim() || undefined,
        referenceId: entryForm.referenceId.trim() || undefined,
      },
      status: entryForm.status,
      parentNotes: entryForm.parentNotes.trim() || undefined,
      astrologerRemarks: entryForm.astrologerRemarks.trim() || undefined,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    const nextEntries = existing
      ? activeBook.entries.map((item) =>
        item.id === entryData.id ? entryData : item,
      )
      : [entryData, ...activeBook.entries];

    const next = upsertMatrimonyBook({
      ...activeBook,
      entries: nextEntries,
    });
    setBooks(next);
    setSelectedEntryId(entryData.id);
    setIsEntryModalOpen(false);
  };

  const handlePatchEntry = (
    entryId: string,
    patch: Partial<Pick<MatrimonyEntry, "status" | "parentNotes" | "astrologerRemarks" | "profileId">>,
  ) => {
    if (!activeBook) return;
    const nextEntries = activeBook.entries.map((item) =>
      item.id === entryId ? { ...item, ...patch, updatedAt: Date.now() } : item,
    );
    const next = upsertMatrimonyBook({
      ...activeBook,
      entries: nextEntries,
    });
    setBooks(next);
  };

  const handleDeleteEntry = (entry: MatrimonyEntry) => {
    if (!activeBook) return;
    if (!window.confirm(`Remove "${entry.birth.name}" from this Matrimony Book?`)) {
      return;
    }
    const nextEntries = activeBook.entries.filter((item) => item.id !== entry.id);
    const next = upsertMatrimonyBook({
      ...activeBook,
      entries: nextEntries,
    });
    setBooks(next);
    if (selectedEntryId === entry.id) {
      setSelectedEntryId("");
    }
  };

  const handleSaveEntryToMainProfiles = (entry: MatrimonyEntry) => {
    const profileId = entry.profileId || generateMatrimonyId("prof");
    saveBirthProfile({
      id: profileId,
      ...entry.birth,
      category: "marriage",
      notes: [
        entry.gotram ? `Gotram: ${entry.gotram}` : "",
        entry.contact.phone ? `Phone: ${entry.contact.phone}` : "",
        entry.contact.sourceCenter ? `Source: ${entry.contact.sourceCenter}` : "",
      ]
        .filter(Boolean)
        .join(" | "),
    });
    handlePatchEntry(entry.id, { profileId });
    setProfiles(readBirthProfiles());
  };

  const handleCopyPhone = async (entryId: string, phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedPhoneId(entryId);
      setTimeout(() => setCopiedPhoneId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportBook = () => {
    if (!activeBook) return;
    const json = exportMatrimonyBookJson(activeBook);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeBook.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "matrimony-book"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBookFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const { book, error } = importMatrimonyBookJson(text);
      if (!book) {
        setImportFeedback(error || "Import failed.");
        return;
      }
      const next = upsertMatrimonyBook(book);
      setBooks(next);
      setActiveBookId(book.id);
      setImportFeedback(`Imported "${book.title}" with ${book.entries.length} entries.`);
      setTimeout(() => setImportFeedback(null), 3500);
    } catch {
      setImportFeedback("Could not read file.");
    }
  };

  const handleOpenFullMatch = (entry: MatrimonyEntry) => {
    if (!primaryProfile) return;
    applyFullMatchUrlParams(primaryProfile, entry.birth);
    onNavigatePage("matching");
  };

  const getWhatsAppHref = (
    entry: MatrimonyEntry,
    summary: MatrimonyBookMatchSummary | null,
    mode: WaTemplateMode,
  ): string | null => {
    if (!activeBook) return null;
    const phone = getEntryWhatsAppPhone(entry);
    if (!phone) return null;
    let message: string | undefined;
    if (mode === "intro") {
      message = buildIntroWhatsAppMessage(entry);
    } else if (mode === "summary" && primaryProfile) {
      message = buildMatchSummaryWhatsAppMessage(primaryProfile.name, entry, summary);
    } else if (mode === "report" && primaryProfile) {
      message = buildCompatibilityReportWhatsAppMessage(primaryProfile, entry, summary);
    } else if (mode === "horoscope" && primaryProfile) {
      message = buildPrimaryHoroscopeWhatsAppMessage(primaryProfile, primaryAstro);
    }
    return buildWhatsAppUrl(phone, activeBook.defaultCountryCode, message);
  };

  const reportPrintData = useMemo(() => {
    if (!isReportModalOpen || !primaryProfile || !selectedEntry) return null;
    return buildMatchingPrintData(primaryProfile, selectedEntry.birth);
  }, [isReportModalOpen, primaryProfile, selectedEntry]);

  const selectedCityObj = useMemo(
    () => cityByKey(entryForm.cityKey),
    [entryForm.cityKey, cityRefreshTick],
  );

  const selectedDetailPanel =
    selectedEntry && activeBook ? (
      <section className="mbook-detail-panel" aria-label="Selected match details">
        <div className="mbook-detail-header">
          <div>
            <h2 style={{ margin: 0, fontSize: "1.2rem" }}>
              {selectedEntry.birth.name}
              {calculateAge(selectedEntry.birth.date) !== null
                ? `, ${calculateAge(selectedEntry.birth.date)} yrs`
                : ""}
            </h2>
            <div className="mbook-entry-sub">
              {selectedEntry.birth.gender} • DOB: {displayBirthDate(selectedEntry.birth.date)} •
              Time: {selectedEntry.birth.time} • {cityByKey(selectedEntry.birth.cityKey).name}
            </div>
          </div>

          <div className="mbook-detail-actions">
            <select
              className="mbook-select"
              aria-label="Match status"
              value={selectedEntry.status}
              onChange={(e) =>
                handlePatchEntry(selectedEntry.id, {
                  status: e.target.value as MatchStatus,
                })
              }
            >
              {MATCH_STATUS_LIST.map((st) => (
                <option key={st.value} value={st.value}>
                  {st.icon} {st.label}
                </option>
              ))}
            </select>
            {primaryProfile && (
              <button
                type="button"
                className="mbook-btn mbook-btn-primary mbook-no-print"
                onClick={() => handleOpenFullMatch(selectedEntry)}
                title="Open full Ashtakoota & Chart comparison"
              >
                Full Match ↗
              </button>
            )}
            <button
              type="button"
              className="mbook-btn mbook-no-print"
              onClick={() => handleOpenEditEntry(selectedEntry)}
              title="Edit match"
            >
              <span aria-hidden="true">✏️</span>
              <span className="mbook-btn-label">Edit</span>
            </button>
            <button
              type="button"
              className="mbook-btn mbook-btn-danger mbook-no-print"
              onClick={() => handleDeleteEntry(selectedEntry)}
              title="Delete match"
            >
              🗑️
            </button>
          </div>
        </div>

        {/* Contact & Call/WhatsApp Card */}
        <div className="mbook-detail-section">
          <h3 className="mbook-section-title">📞 Contact &amp; Biodata</h3>
          <div className="mbook-info-grid">
            <div className="mbook-info-item">
              <span>Phone Number</span>
              <strong>{selectedEntry.contact.phone || "Not added"}</strong>
            </div>
            <div className="mbook-info-item">
              <span>Contact Person</span>
              <strong>{selectedEntry.contact.contactPerson || "—"}</strong>
            </div>
            <div className="mbook-info-item">
              <span>Matrimony Center / Source</span>
              <strong>
                {selectedEntry.contact.sourceCenter || "—"}
                {selectedEntry.contact.referenceId
                  ? ` (ID: ${selectedEntry.contact.referenceId})`
                  : ""}
              </strong>
            </div>
            <div className="mbook-info-item">
              <span>Gotram &amp; Pravara</span>
              <strong>{selectedEntry.gotram || "—"}</strong>
              {selectedEntry.gotraId && getGotraMap()[selectedEntry.gotraId]?.rishis.length ? (
                <div style={{ fontSize: "0.75rem", color: "var(--jk-text-muted)" }}>
                  {getGotraMap()[selectedEntry.gotraId].rishis.join(" • ")}
                </div>
              ) : null}
            </div>
            <div className="mbook-info-item">
              <span>Education / Job</span>
              <strong>{selectedEntry.educationOrJob || "—"}</strong>
            </div>
            <div className="mbook-info-item">
              <span>Current Location</span>
              <strong>{selectedEntry.location || "—"}</strong>
            </div>
          </div>

          {selectedEntry.contact.phone && (
            <div
              className="mbook-no-print"
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "0.5rem",
                alignItems: "center",
                marginTop: "0.35rem",
              }}
            >
              {normalizePhoneForTel(
                selectedEntry.contact.phone,
                activeBook.defaultCountryCode,
              ) && (
                  <a
                    href={`tel:${normalizePhoneForTel(
                      selectedEntry.contact.phone,
                      activeBook.defaultCountryCode,
                    )}`}
                    className="mbook-btn mbook-btn-call"
                  >
                    📞 Call Now
                  </a>
                )}

              <select
                className="mbook-select"
                aria-label="WhatsApp message template"
                value={waTemplateMode}
                onChange={(e) => setWaTemplateMode(e.target.value as WaTemplateMode)}
              >
                <option value="intro">WA: Intro Message</option>
                <option value="summary">WA: Send Match Summary</option>
                <option value="report">WA: Compatibility Report (PDF)</option>
                <option value="horoscope">WA: Primary Profile Horoscope</option>
                <option value="empty">WA: Blank Chat</option>
              </select>

              {waTemplateMode === "report" && primaryProfile && (
                <button
                  type="button"
                  className="mbook-btn"
                  onClick={() => setIsReportModalOpen(true)}
                  title="Download Compatibility Report PDF to attach on WhatsApp"
                >
                  📄 Compatibility PDF
                </button>
              )}

              {getWhatsAppHref(selectedEntry, selectedSummary, waTemplateMode) && (
                <a
                  href={getWhatsAppHref(selectedEntry, selectedSummary, waTemplateMode) || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mbook-btn mbook-btn-wa"
                >
                  💬 Open WhatsApp
                </a>
              )}

              <button
                type="button"
                className="mbook-btn"
                onClick={() => handleCopyPhone(selectedEntry.id, selectedEntry.contact.phone)}
              >
                {copiedPhoneId === selectedEntry.id ? "✅ Copied" : "📋 Copy"}
              </button>
            </div>
          )}
        </div>

        {/* Astrology Quick Summary */}
        {selectedSummary && (
          <div className="mbook-detail-section">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "0.5rem",
              }}
            >
              <h3 className="mbook-section-title">🔮 Astrology Match Summary</h3>
              <span
                className={`mbook-score-badge ${getScoreBadgeClass(
                  selectedSummary.ashtakuta.totalScore,
                )}`}
              >
                Ashtakoota: {selectedSummary.ashtakuta.totalScore} /{" "}
                {selectedSummary.ashtakuta.maxScore}
              </span>
            </div>

            <div className="mbook-info-grid">
              <div className="mbook-info-item">
                <span>Nakshatra &amp; Rashi</span>
                <strong>
                  {selectedSummary.entryNakshatra} (Pada {selectedSummary.entryPada}) •{" "}
                  {selectedSummary.entryRashi}
                </strong>
              </div>
              <div className="mbook-info-item">
                <span>Lagna &amp; Current Dasha</span>
                <strong>
                  {selectedSummary.entryLagna} • {selectedSummary.entryCurrentDasha}
                </strong>
              </div>
              <div className="mbook-info-item">
                <span>Kuja Dosha Check</span>
                <strong>
                  {selectedSummary.kujaCompatible ? "✅ Compatible" : "⚠️ Check Needed"} (
                  {selectedSummary.kujaEntry.label})
                </strong>
              </div>
              {selectedGotraMatch && (
                <div className="mbook-info-item">
                  <span>Gotra &amp; Pravara Check</span>
                  <strong>
                    {selectedGotraMatch.status === "different"
                      ? "✅ "
                      : selectedGotraMatch.status === "same_pravara"
                        ? "⚠️ "
                        : "❌ "}
                    {selectedGotraMatch.detail}
                  </strong>
                </div>
              )}
              <div className="mbook-info-item">
                <span>Paapa Samyam</span>
                <strong>
                  {selectedSummary.paapaSamyam.compatible ? "✅ " : "⚠️ "}
                  {selectedSummary.paapaSamyam.summary}
                </strong>
              </div>
              <div className="mbook-info-item">
                <span>Dasha Sandhi</span>
                <strong>
                  {selectedSummary.dashaSandhi.hasSandhi ? "⚠️ " : "✅ "}
                  {selectedSummary.dashaSandhi.hasSandhi
                    ? selectedSummary.dashaSandhi.detail
                    : selectedSummary.dashaSandhi.label}
                </strong>
              </div>
            </div>

            <div className="mbook-kuta-grid">
              {selectedSummary.ashtakuta.kutas.map((kuta) => (
                <div key={kuta.name} className="mbook-kuta-cell">
                  <span>{kuta.name}</span>
                  <strong>
                    {kuta.score}/{kuta.max}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Notebook Notes */}
        <div className="mbook-detail-section">
          <h3 className="mbook-section-title">📝 Notebook Remarks</h3>
          <div className="mbook-field">
            <label htmlFor="mbook-parent-notes">Parent / Family Notes</label>
            <textarea
              id="mbook-parent-notes"
              className="mbook-textarea"
              placeholder="e.g., Father spoke on Sunday, planning to meet next week..."
              value={selectedEntry.parentNotes ?? ""}
              onChange={(e) =>
                handlePatchEntry(selectedEntry.id, {
                  parentNotes: e.target.value,
                })
              }
            />
          </div>
          <div className="mbook-field">
            <label htmlFor="mbook-astro-remarks">Astrologer Remarks</label>
            <textarea
              id="mbook-astro-remarks"
              className="mbook-textarea"
              placeholder="e.g., Guruji checked Dasha sandhi & Nadi exception..."
              value={selectedEntry.astrologerRemarks ?? ""}
              onChange={(e) =>
                handlePatchEntry(selectedEntry.id, {
                  astrologerRemarks: e.target.value,
                })
              }
            />
          </div>

          <div className="mbook-no-print" style={{ display: "flex", gap: "0.5rem" }}>
            <button
              type="button"
              className="mbook-btn"
              onClick={() => handleSaveEntryToMainProfiles(selectedEntry)}
            >
              {selectedEntry.profileId ? "✅ Synced to Profiles" : "👥 Save to Main Profiles"}
            </button>
          </div>
        </div>
      </section>
    ) : null;

  return (
    <div className="mbook-page">
      {/* Header */}
      <header className="mbook-header mbook-screen-only">
        <div className="mbook-header-left">
          <div className="mbook-title-wrap">
            <span aria-hidden="true">📖</span>
            <h1 className="mbook-title">Matrimony Book</h1>
          </div>
          {books.length > 0 && (
            <select
              className="mbook-select mbook-book-select"
              aria-label="Select Matrimony Book"
              value={activeBook?.id ?? ""}
              onChange={(e) => {
                setActiveBookId(e.target.value);
                setSelectedEntryId("");
                setMobileExpandedId(null);
                setCompareIds([]);
              }}
            >
              {books.map((book) => (
                <option key={book.id} value={book.id}>
                  {book.title} ({book.entries.length})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="mbook-header-actions">
          <button
            type="button"
            className="mbook-btn mbook-btn-primary"
            onClick={handleOpenNewBookModal}
          >
            <span>➕</span>
            <span>New Book</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: "none" }}
            onChange={handleImportBookFile}
          />
          <button
            type="button"
            className="mbook-btn"
            onClick={() => fileInputRef.current?.click()}
            title="Import a shared Matrimony Book JSON"
          >
            <span aria-hidden="true">📥</span>
            <span className="mbook-btn-label">Import</span>
          </button>
          {activeBook && (
            <>
              <button
                type="button"
                className="mbook-btn"
                onClick={handleExportBook}
                title="Export this Book as JSON for backup or sharing with Astrologer"
              >
                <span aria-hidden="true">📤</span>
                <span className="mbook-btn-label">Export</span>
              </button>
              <button
                type="button"
                className="mbook-btn"
                onClick={() => window.print()}
                title="Print Matrimony Book"
              >
                <span aria-hidden="true">🖨️</span>
                <span className="mbook-btn-label">Print</span>
              </button>
              <button
                type="button"
                className="mbook-btn mbook-btn-danger"
                onClick={handleDeleteActiveBook}
                title="Delete current Matrimony Book"
              >
                <span aria-hidden="true">🗑️</span>
              </button>
            </>
          )}
        </div>
      </header>

      <main className="mbook-main mbook-screen-only">
        {importFeedback && (
          <div className="mbook-stat-chip" role="status">
            <span>ℹ️ {importFeedback}</span>
          </div>
        )}

        {/* Empty State: No Books Yet */}
        {!activeBook ? (
          <div className="mbook-empty-card">
            <div style={{ fontSize: "2.4rem" }} aria-hidden="true">
              📖💍
            </div>
            <h2 style={{ margin: 0 }}>Create Your First Matrimony Book</h2>
            <p style={{ margin: 0, maxWidth: 520, color: "var(--jk-text-secondary)" }}>
              Keep all bride/groom profiles from matrimony centers in one organized digital
              notebook—with automatic Ashtakoota &amp; Kuja Dosha scores, parent notes,
              astrologer remarks, and 1-tap Call &amp; WhatsApp links.
            </p>
            {profiles.length === 0 ? (
              <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="mbook-btn mbook-btn-primary"
                  onClick={() => onNavigatePage("profiles")}
                >
                  👥 Add Primary Profile in Profiles First
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="mbook-btn mbook-btn-primary"
                onClick={handleOpenNewBookModal}
              >
                ➕ Create Matrimony Book
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Primary Profile Banner */}
            <section className="mbook-primary-banner" aria-label="Primary profile summary">
              <div className="mbook-primary-info">
                {primaryProfile ? (
                  <>
                    <h2>
                      {primaryProfile.gender === "Female" ? "👰" : "🤵"} Primary:{" "}
                      {primaryProfile.name}
                    </h2>
                    <div className="mbook-primary-meta">
                      {displayBirthDate(primaryProfile.date)} •{" "}
                      {primaryQuick
                        ? `${primaryQuick.nakshatra} (Pada ${primaryQuick.pada}) • ${primaryQuick.rashi} • ${primaryQuick.kujaLabel} • Dasha: ${primaryQuick.currentDasha}`
                        : primaryAstro
                          ? `${primaryAstro.nakshatraName} (Pada ${primaryAstro.pada}) • ${primaryAstro.rashiName}`
                          : "Chart ready"}
                    </div>
                    <div
                      style={{
                        marginTop: "0.45rem",
                        display: "flex",
                        alignItems: "flex-start",
                        gap: "0.5rem",
                        flexWrap: "wrap",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "0.8rem",
                          fontWeight: 600,
                          color: "var(--jk-text-secondary)",
                          paddingTop: "0.4rem",
                        }}
                      >
                        Primary Gotram:
                      </span>
                      <div style={{ minWidth: 230, flex: "1 1 240px", maxWidth: 360 }}>
                        <GotraAutocomplete
                          inputId="primary-gotram-input"
                          placeholder="Select Primary Gotram & Pravara..."
                          value={activeBook.primaryGotram ?? ""}
                          selectedId={activeBook.primaryGotraId}
                          onChange={(text, gId) => handleUpdatePrimaryGotram(text, gId)}
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <div>
                    <strong>Primary Profile Missing</strong>
                    <div className="mbook-primary-meta">
                      Select a saved profile below to compute match scores:
                      <select
                        className="mbook-select"
                        style={{ marginLeft: "0.5rem" }}
                        value=""
                        onChange={(e) => handleChangePrimaryProfile(e.target.value)}
                      >
                        <option value="" disabled>
                          Choose primary profile...
                        </option>
                        {profiles.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.gender})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <div className="mbook-stats-row">
                <span className="mbook-stat-chip">
                  Total: <strong>{activeBook.entries.length}</strong>
                </span>
                <span className="mbook-stat-chip">
                  ⭐ Shortlisted: <strong>{statusCounts.shortlisted}</strong>
                </span>
                <span className="mbook-stat-chip">
                  🔮 Checked: <strong>{statusCounts.astrologer_checked}</strong>
                </span>
                <span className="mbook-stat-chip">
                  📞 Spoken: <strong>{statusCounts.family_spoken}</strong>
                </span>
              </div>
            </section>

            {/* Search, Filter & Add Toolbar */}
            <section className="mbook-toolbar" aria-label="Search and filters">
              <div className="mbook-toolbar-top">
                <input
                  type="text"
                  className="mbook-search-input"
                  placeholder="Search by name, gotram, phone, center, location, notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <div className="mbook-toolbar-controls">
                  <select
                    className="mbook-select"
                    aria-label="Sort matches"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as "score" | "recent" | "status")}
                  >
                    <option value="score">Sort: Guna Score (High → Low)</option>
                    <option value="recent">Sort: Recently Added</option>
                    <option value="status">Sort: Status</option>
                  </select>
                  <button
                    type="button"
                    className="mbook-btn mbook-btn-primary"
                    onClick={handleOpenAddEntry}
                  >
                    ➕ Add Match
                  </button>
                </div>
              </div>

              <div className="mbook-filter-pills">
                <button
                  type="button"
                  className={`mbook-pill ${statusFilter === "all" ? "active" : ""}`}
                  onClick={() => setStatusFilter("all")}
                >
                  All ({activeBook.entries.length})
                </button>
                {MATCH_STATUS_LIST.map((st) => (
                  <button
                    key={st.value}
                    type="button"
                    className={`mbook-pill ${statusFilter === st.value ? "active" : ""}`}
                    onClick={() => setStatusFilter(st.value)}
                  >
                    {st.icon} {st.shortLabel} ({statusCounts[st.value]})
                  </button>
                ))}
              </div>
            </section>

            {/* Side-by-Side Compare Bar */}
            {compareEntries.length > 0 && (
              <div className="mbook-compare-bar mbook-no-print">
                <div>
                  <strong>Compare ({compareEntries.length}/3):</strong>{" "}
                  {compareEntries.map((e) => e.birth.name).join(" vs ")}
                </div>
                <div style={{ display: "flex", gap: "0.45rem" }}>
                  <button
                    type="button"
                    className="mbook-btn mbook-btn-primary"
                    disabled={compareEntries.length < 2}
                    onClick={() => setIsCompareModalOpen(true)}
                  >
                    ⚖️ Compare Side-by-Side
                  </button>
                  <button
                    type="button"
                    className="mbook-btn"
                    onClick={() => setCompareIds([])}
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            {/* Master-Detail Notebook */}
            {filteredEntries.length === 0 ? (
              <div className="mbook-empty-card">
                <p style={{ margin: 0, color: "var(--jk-text-secondary)" }}>
                  {activeBook.entries.length === 0
                    ? "No matches added to this book yet. Click '+ Add Match' to record your first profile."
                    : "No matches match your current search or filter."}
                </p>
                {activeBook.entries.length === 0 && (
                  <button
                    type="button"
                    className="mbook-btn mbook-btn-primary"
                    onClick={handleOpenAddEntry}
                  >
                    ➕ Add First Match
                  </button>
                )}
              </div>
            ) : (
              <div className="mbook-workspace">
                {/* Left: Entries Index */}
                <div className="mbook-list-panel">
                  {filteredEntries.map((entry) => {
                    const summary = entrySummaries.get(entry.id) ?? null;
                    const age = calculateAge(entry.birth.date);
                    const statusMeta = MATCH_STATUS_MAP[entry.status];
                    const telHref = normalizePhoneForTel(
                      entry.contact.phone,
                      activeBook.defaultCountryCode,
                    );
                    const waHref = getWhatsAppHref(entry, summary, "intro");
                    const isSelected = selectedEntry?.id === entry.id;

                    return (
                      <div key={entry.id}>
                        <article
                          className={`mbook-entry-card ${isSelected ? "selected" : ""}`}
                          onClick={() => {
                            setSelectedEntryId(entry.id);
                            setMobileExpandedId((prev) =>
                              prev === entry.id ? null : entry.id,
                            );
                          }}
                        >
                          <div className="mbook-entry-top">
                            <div>
                              <h3 className="mbook-entry-name">
                                {entry.birth.name}
                                {age !== null ? ` (${age}y)` : ""}
                              </h3>
                              <div className="mbook-entry-sub">
                                {summary
                                  ? `${summary.entryNakshatra} (${summary.entryPada}) • ${summary.entryRashi}`
                                  : displayBirthDate(entry.birth.date)}
                              </div>
                            </div>
                            {summary && (
                              <span
                                className={`mbook-score-badge ${getScoreBadgeClass(
                                  summary.ashtakuta.totalScore,
                                )}`}
                              >
                                {summary.ashtakuta.totalScore}/36
                              </span>
                            )}
                          </div>

                          <div className="mbook-entry-meta">
                            {entry.location && <span>📍 {entry.location}</span>}
                            {entry.contact.sourceCenter && (
                              <span>🏢 {entry.contact.sourceCenter}</span>
                            )}
                            {summary && (
                              <span>
                                {summary.kujaCompatible ? "✅ Kuja OK" : "⚠️ Check Kuja"}
                              </span>
                            )}
                            {summary?.dashaSandhi.hasSandhi && <span>⚠️ Dasha Sandhi</span>}
                            {(() => {
                              const gm = entryGotraMatches.get(entry.id);
                              if (!gm) return null;
                              const icon =
                                gm.status === "different"
                                  ? "✅"
                                  : gm.status === "same_pravara"
                                    ? "⚠️"
                                    : "❌";
                              return (
                                <span>
                                  {icon} {gm.label}
                                </span>
                              );
                            })()}
                          </div>

                          <div className="mbook-entry-footer">
                            <span
                              className="mbook-status-badge"
                              style={{
                                color: statusMeta.color,
                                backgroundColor: statusMeta.bgColor,
                              }}
                            >
                              {statusMeta.icon} {statusMeta.shortLabel}
                            </span>

                            <div
                              className="mbook-quick-contact"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <label
                                className="mbook-compare-check"
                                title={
                                  !compareIds.includes(entry.id) && compareIds.length >= 3
                                    ? "Max 3 matches can be compared"
                                    : "Select to compare side-by-side"
                                }
                              >
                                <input
                                  type="checkbox"
                                  checked={compareIds.includes(entry.id)}
                                  disabled={!compareIds.includes(entry.id) && compareIds.length >= 3}
                                  onChange={() => toggleCompareEntry(entry.id)}
                                />
                                <span>Compare</span>
                              </label>
                              {telHref && (
                                <a
                                  href={`tel:${telHref}`}
                                  className="mbook-mini-action mbook-btn-call"
                                  title={`Call ${entry.contact.phone}`}
                                >
                                  📞 Call
                                </a>
                              )}
                              {waHref && (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mbook-mini-action mbook-btn-wa"
                                  title="Message on WhatsApp"
                                >
                                  💬 WA
                                </a>
                              )}
                            </div>
                          </div>
                        </article>
                        {isSelected && mobileExpandedId === entry.id && selectedDetailPanel && (
                          <div className="mbook-mobile-inline-detail">{selectedDetailPanel}</div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Right: Selected Notebook Page (Desktop) */}
                <div className="mbook-desktop-detail">{selectedDetailPanel}</div>
              </div>
            )}
          </>
        )}
      </main>

      {/* New Book Modal */}
      {isBookModalOpen && (
        <div
          className="mbook-modal-backdrop mbook-screen-only"
          role="dialog"
          aria-modal="true"
          aria-label="Create Matrimony Book"
        >
          <form className="mbook-modal" onSubmit={handleCreateBook}>
            <div className="mbook-modal-header">
              <h2 style={{ margin: 0 }}>📖 Create New Matrimony Book</h2>
              <button
                type="button"
                className="mbook-modal-close"
                aria-label="Close modal"
                onClick={() => setIsBookModalOpen(false)}
              >
                ✕
              </button>
            </div>
            <div className="mbook-modal-body">
              <div className="mbook-field">
                <label htmlFor="book-title-input">Book Title</label>
                <input
                  id="book-title-input"
                  type="text"
                  required
                  placeholder="e.g., Sravani Alliances 2026"
                  value={newBookTitle}
                  onChange={(e) => setNewBookTitle(e.target.value)}
                />
              </div>

              <div className="mbook-field">
                <label htmlFor="book-primary-select">Primary Bride / Groom Profile</label>
                <select
                  id="book-primary-select"
                  required
                  value={newBookPrimaryId}
                  onChange={(e) => setNewBookPrimaryId(e.target.value)}
                >
                  <option value="" disabled>
                    Select primary profile...
                  </option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.gender} • {displayBirthDate(p.date)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="mbook-field">
                <label htmlFor="book-cc-input">Default Country Code (for Call/WhatsApp)</label>
                <input
                  id="book-cc-input"
                  type="text"
                  placeholder="91"
                  value={newBookCountryCode}
                  onChange={(e) => setNewBookCountryCode(e.target.value)}
                />
              </div>
            </div>

            <div className="mbook-modal-footer">
              <button
                type="button"
                className="mbook-btn"
                onClick={() => setIsBookModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="mbook-btn mbook-btn-primary">
                Create Book
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add / Edit Match Modal */}
      {isEntryModalOpen && (
        <div
          className="mbook-modal-backdrop mbook-screen-only"
          role="dialog"
          aria-modal="true"
          aria-label={entryForm.id ? "Edit Match" : "Add Match"}
        >
          <form className="mbook-modal" onSubmit={handleSaveEntry}>
            <div className="mbook-modal-header">
              <div>
                <h2 style={{ margin: 0 }}>
                  {entryForm.id ? "✏️ Edit Match Entry" : "➕ Add Match to Book"}
                </h2>
                <div className="mbook-entry-sub">
                  Auto-set as <strong>{defaultMatchGender}</strong> match
                  {primaryProfile ? ` for ${primaryProfile.name}` : ""}
                </div>
              </div>
              <button
                type="button"
                className="mbook-modal-close"
                aria-label="Close modal"
                onClick={() => setIsEntryModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <div className="mbook-modal-body">
              {availableMatchProfiles.length > 0 && (
                <div className="mbook-field">
                  <label htmlFor="mbook-saved-profile-pick">
                    Pick from Saved Profiles (Optional — or enter manually below)
                  </label>
                  <select
                    id="mbook-saved-profile-pick"
                    value={selectedSavedProfileId}
                    onChange={(e) => handlePickSavedProfile(e.target.value)}
                  >
                    <option value="">-- Enter Manually --</option>
                    {availableMatchProfiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.gender} • {displayBirthDate(p.date)} •{" "}
                        {p.placeName || cityByKey(p.cityKey).name})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="mbook-form-grid">
                <div className="mbook-field">
                  <label>Full Name *</label>
                  <input
                    type="text"
                    required
                    value={entryForm.name}
                    onChange={(e) => setEntryForm({ ...entryForm, name: e.target.value })}
                  />
                </div>
                <div className="mbook-field">
                  <label>Status</label>
                  <select
                    value={entryForm.status}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, status: e.target.value as MatchStatus })
                    }
                  >
                    {MATCH_STATUS_LIST.map((st) => (
                      <option key={st.value} value={st.value}>
                        {st.icon} {st.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mbook-field">
                  <label>Date of Birth *</label>
                  <input
                    type="date"
                    required
                    value={entryForm.date}
                    onChange={(e) => setEntryForm({ ...entryForm, date: e.target.value })}
                  />
                </div>
                <div className="mbook-field">
                  <label>Time of Birth *</label>
                  <input
                    type="time"
                    step="1"
                    required
                    value={entryForm.time}
                    onChange={(e) => setEntryForm({ ...entryForm, time: e.target.value })}
                  />
                </div>
                <div className="mbook-field" style={{ gridColumn: "1 / -1" }}>
                  <label>Birth Place (City / Open Maps)</label>
                  <div className="mbook-place-row">
                    <select
                      value={entryForm.cityKey}
                      onChange={(e) =>
                        setEntryForm({
                          ...entryForm,
                          cityKey: e.target.value,
                          manualCoords: false,
                          placeName: undefined,
                          latitude: undefined,
                          longitude: undefined,
                          timezoneOffset: undefined,
                        })
                      }
                    >
                      {allCities.map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="mbook-btn"
                      onClick={() => setIsMapModalOpen(true)}
                      title="Search place on OpenStreetMap to get exact Latitude & Longitude"
                    >
                      🗺️ Search
                    </button>
                  </div>
                  <span style={{ fontSize: "0.75rem", color: "var(--jk-text-muted)" }}>
                    Coords:{" "}
                    {(entryForm.manualCoords && typeof entryForm.latitude === "number"
                      ? entryForm.latitude
                      : selectedCityObj.latitude
                    ).toFixed(4)}
                    °,{" "}
                    {(entryForm.manualCoords && typeof entryForm.longitude === "number"
                      ? entryForm.longitude
                      : selectedCityObj.longitude
                    ).toFixed(4)}
                    ° ({entryForm.placeName || selectedCityObj.name})
                  </span>
                </div>
              </div>

              <div className="mbook-form-grid">
                <div className="mbook-field">
                  <label>Whatsapp Number</label>
                  <input
                    type="tel"
                    placeholder="e.g., 9876543210 or +91 9876543210"
                    value={entryForm.phone}
                    onChange={(e) => setEntryForm({ ...entryForm, phone: e.target.value })}
                  />
                </div>
                <div className="mbook-field">
                  <label>Contact Person</label>
                  <input
                    type="text"
                    placeholder="e.g., Father (Ramesh) / Broker"
                    value={entryForm.contactPerson}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, contactPerson: e.target.value })
                    }
                  />
                </div>
                <div className="mbook-field">
                  <label>Matrimony Center / Source</label>
                  <input
                    type="text"
                    placeholder="e.g., Sri Sai Matrimony"
                    value={entryForm.sourceCenter}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, sourceCenter: e.target.value })
                    }
                  />
                </div>
                <div className="mbook-field">
                  <label>Center Reference ID</label>
                  <input
                    type="text"
                    placeholder="e.g., SSM-402"
                    value={entryForm.referenceId}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, referenceId: e.target.value })
                    }
                  />
                </div>
                <div className="mbook-field full">
                  <label htmlFor="entry-gotram-input">Gotram &amp; Pravara</label>
                  <GotraAutocomplete
                    inputId="entry-gotram-input"
                    placeholder="Search Gotram or Rishi (e.g., Bharadwaja, Vasishtha)"
                    value={entryForm.gotram}
                    selectedId={entryForm.gotraId}
                    onChange={(text, gId) =>
                      setEntryForm({ ...entryForm, gotram: text, gotraId: gId })
                    }
                  />
                </div>
                <div className="mbook-field">
                  <label>Education / Job</label>
                  <input
                    type="text"
                    placeholder="e.g., Software Eng"
                    value={entryForm.educationOrJob}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, educationOrJob: e.target.value })
                    }
                  />
                </div>
                <div className="mbook-field">
                  <label>Current Location</label>
                  <input
                    type="text"
                    placeholder="e.g., Hyderabad"
                    value={entryForm.location}
                    onChange={(e) => setEntryForm({ ...entryForm, location: e.target.value })}
                  />
                </div>
              </div>

              <div className="mbook-field">
                <label>
                  <input
                    type="checkbox"
                    checked={entryForm.whatsappSameAsPhone}
                    onChange={(e) =>
                      setEntryForm({
                        ...entryForm,
                        whatsappSameAsPhone: e.target.checked,
                      })
                    }
                  />{" "}
                  WhatsApp number is same as Phone number
                </label>
              </div>

              {!entryForm.whatsappSameAsPhone && (
                <div className="mbook-field">
                  <label>Separate WhatsApp Number</label>
                  <input
                    type="tel"
                    placeholder="WhatsApp number"
                    value={entryForm.whatsappNumber}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, whatsappNumber: e.target.value })
                    }
                  />
                </div>
              )}

              <div className="mbook-field">
                <label>Parent Notes</label>
                <textarea
                  className="mbook-textarea"
                  value={entryForm.parentNotes}
                  onChange={(e) =>
                    setEntryForm({ ...entryForm, parentNotes: e.target.value })
                  }
                />
              </div>

              <div className="mbook-field">
                <label>Astrologer Remarks</label>
                <textarea
                  className="mbook-textarea"
                  value={entryForm.astrologerRemarks}
                  onChange={(e) =>
                    setEntryForm({ ...entryForm, astrologerRemarks: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="mbook-modal-footer">
              <button
                type="button"
                className="mbook-btn"
                onClick={() => setIsEntryModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="mbook-btn mbook-btn-primary">
                Save Match
              </button>
            </div>
          </form>
        </div>
      )}

      {/* OpenStreetMap Location Picker */}
      <MapLocationModal
        isOpen={isMapModalOpen}
        onClose={() => setIsMapModalOpen(false)}
        currentCity={selectedCityObj}
        onSelectCity={(newCityKey) => {
          setCityRefreshTick((t) => t + 1);
          setEntryForm((prev) => ({
            ...prev,
            cityKey: newCityKey,
            manualCoords: false,
            placeName: undefined,
            latitude: undefined,
            longitude: undefined,
            timezoneOffset: undefined,
          }));
          setIsMapModalOpen(false);
        }}
      />

      {/* Side-by-Side Comparison Modal */}
      {isCompareModalOpen && compareEntries.length >= 2 && (
        <div
          className="mbook-modal-backdrop mbook-screen-only"
          role="dialog"
          aria-modal="true"
          aria-label="Side-by-Side Match Comparison"
        >
          <div className="mbook-modal mbook-compare-modal">
            <div className="mbook-modal-header">
              <div>
                <h2 style={{ margin: 0 }}>⚖️ Side-by-Side Match Comparison</h2>
                {primaryProfile && (
                  <div className="mbook-entry-sub">
                    Primary: {primaryProfile.name}
                    {activeBook?.primaryGotram ? ` (${activeBook.primaryGotram})` : ""}
                  </div>
                )}
              </div>
              <button
                type="button"
                className="mbook-modal-close"
                aria-label="Close comparison"
                onClick={() => setIsCompareModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <div className="mbook-compare-table-wrap">
              <table className="mbook-compare-table">
                <thead>
                  <tr>
                    <th className="mbook-compare-row-label">Field</th>
                    {compareEntries.map((entry) => {
                      const age = calculateAge(entry.birth.date);
                      return (
                        <th key={entry.id}>
                          {entry.birth.name}
                          {age !== null ? ` (${age}y)` : ""}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="mbook-compare-row-label">Status</td>
                    {compareEntries.map((entry) => {
                      const st = MATCH_STATUS_MAP[entry.status];
                      return (
                        <td key={entry.id}>
                          <span
                            className="mbook-status-badge"
                            style={{ color: st.color, backgroundColor: st.bgColor }}
                          >
                            {st.icon} {st.label}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Ashtakoota Score</td>
                    {compareEntries.map((entry) => {
                      const s = entrySummaries.get(entry.id);
                      return (
                        <td key={entry.id}>
                          {s ? (
                            <span
                              className={`mbook-score-badge ${getScoreBadgeClass(
                                s.ashtakuta.totalScore,
                              )}`}
                            >
                              {s.ashtakuta.totalScore} / {s.ashtakuta.maxScore}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Nakshatra &amp; Rashi</td>
                    {compareEntries.map((entry) => {
                      const s = entrySummaries.get(entry.id);
                      return (
                        <td key={entry.id}>
                          {s ? `${s.entryNakshatra} (Pada ${s.entryPada}) • ${s.entryRashi}` : "—"}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Lagna &amp; Dasha</td>
                    {compareEntries.map((entry) => {
                      const s = entrySummaries.get(entry.id);
                      return (
                        <td key={entry.id}>
                          {s ? `${s.entryLagna} • ${s.entryCurrentDasha}` : "—"}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Kuja Dosha</td>
                    {compareEntries.map((entry) => {
                      const s = entrySummaries.get(entry.id);
                      return (
                        <td key={entry.id}>
                          {s
                            ? `${s.kujaCompatible ? "✅ Compatible" : "⚠️ Check Needed"} (${s.kujaEntry.label})`
                            : "—"}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Paapa Samyam</td>
                    {compareEntries.map((entry) => {
                      const s = entrySummaries.get(entry.id);
                      return (
                        <td key={entry.id}>
                          {s
                            ? `${s.paapaSamyam.compatible ? "✅ " : "⚠️ "}${s.paapaSamyam.summary}`
                            : "—"}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Dasha Sandhi</td>
                    {compareEntries.map((entry) => {
                      const s = entrySummaries.get(entry.id);
                      return (
                        <td key={entry.id}>
                          {s
                            ? `${s.dashaSandhi.hasSandhi ? "⚠️ " : "✅ "}${s.dashaSandhi.hasSandhi
                              ? s.dashaSandhi.detail
                              : s.dashaSandhi.label
                            }`
                            : "—"}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Gotra &amp; Pravara</td>
                    {compareEntries.map((entry) => {
                      const gm = entryGotraMatches.get(entry.id);
                      return (
                        <td key={entry.id}>
                          <strong>{entry.gotram || "—"}</strong>
                          {gm && (
                            <div style={{ fontSize: "0.78rem", marginTop: "0.15rem" }}>
                              {gm.status === "different"
                                ? "✅ "
                                : gm.status === "same_pravara"
                                  ? "⚠️ "
                                  : "❌ "}
                              {gm.detail}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Education / Job</td>
                    {compareEntries.map((entry) => (
                      <td key={entry.id}>{entry.educationOrJob || "—"}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Location</td>
                    {compareEntries.map((entry) => (
                      <td key={entry.id}>{entry.location || "—"}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Contact &amp; Source</td>
                    {compareEntries.map((entry) => (
                      <td key={entry.id}>
                        {entry.contact.phone || "—"}
                        {entry.contact.sourceCenter ? (
                          <div style={{ fontSize: "0.76rem", color: "var(--jk-text-muted)" }}>
                            {entry.contact.sourceCenter}
                          </div>
                        ) : null}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="mbook-compare-row-label">Notes &amp; Remarks</td>
                    {compareEntries.map((entry) => (
                      <td key={entry.id}>
                        {entry.parentNotes && <div>Family: {entry.parentNotes}</div>}
                        {entry.astrologerRemarks && <div>Astro: {entry.astrologerRemarks}</div>}
                        {!entry.parentNotes && !entry.astrologerRemarks && "—"}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <button
                type="button"
                className="mbook-btn"
                onClick={() => {
                  setCompareIds([]);
                  setIsCompareModalOpen(false);
                }}
              >
                Clear &amp; Close
              </button>
              <button
                type="button"
                className="mbook-btn mbook-btn-primary"
                onClick={() => setIsCompareModalOpen(false)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Compatibility Report PDF Modal */}
      {isReportModalOpen && reportPrintData && (
        <Suspense fallback={null}>
          <MatchingPrintModal
            isOpen={isReportModalOpen}
            onClose={() => setIsReportModalOpen(false)}
            boy={reportPrintData.boy}
            girl={reportPrintData.girl}
            ashtakuta={reportPrintData.ashtakuta}
            ayanamshaLabel={reportPrintData.ayanamshaLabel}
          />
        </Suspense>
      )}

      {/* Compact Black & White Text-Oriented Print Sheet */}
      {activeBook && (
        <section className="mbook-print-sheet" aria-label="Printable Matrimony Book">
          <h1 className="mbook-print-title">{activeBook.title}</h1>
          <p className="mbook-print-primary">
            {primaryProfile
              ? `Primary: ${primaryProfile.name} (${primaryProfile.gender}) | DOB: ${displayBirthDate(primaryProfile.date)} ${primaryProfile.time}${primaryAstro
                ? ` | ${primaryAstro.nakshatraName} (Pada ${primaryAstro.pada}), ${primaryAstro.rashiName}`
                : ""
              }`
              : "Primary Profile: Not selected"}{" "}
            | Matches: {filteredEntries.length}
          </p>

          <table className="mbook-print-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Name / DOB / Place</th>
                <th>Nakshatra / Rashi / Kuja</th>
                <th>Score</th>
                <th>Contact &amp; Source</th>
                <th>Status</th>
                <th>Notes &amp; Remarks</th>
              </tr>
            </thead>
            <tbody>
              {filteredEntries.map((entry, idx) => {
                const summary = entrySummaries.get(entry.id) ?? null;
                const gm = entryGotraMatches.get(entry.id) ?? null;
                const age = calculateAge(entry.birth.date);
                const statusMeta = MATCH_STATUS_MAP[entry.status];
                const place = entry.birth.placeName || cityByKey(entry.birth.cityKey).name;
                return (
                  <tr key={entry.id}>
                    <td>{idx + 1}</td>
                    <td>
                      <strong>{entry.birth.name}</strong>
                      {age !== null ? ` (${age}y)` : ""}
                      <br />
                      {displayBirthDate(entry.birth.date)} {entry.birth.time}
                      <br />
                      {place}
                      {entry.gotram ? ` | Gotram: ${entry.gotram}` : ""}
                      {gm ? ` (${gm.label})` : ""}
                      {entry.educationOrJob ? ` | ${entry.educationOrJob}` : ""}
                    </td>
                    <td>
                      {summary ? (
                        <>
                          {summary.entryNakshatra} ({summary.entryPada})
                          <br />
                          {summary.entryRashi} | Lagna: {summary.entryLagna}
                          <br />
                          Kuja: {summary.kujaCompatible ? "Compatible" : "Check"} (
                          {summary.kujaEntry.label})
                          <br />
                          Paapa: {summary.paapaSamyam.summary}
                          <br />
                          Sandhi: {summary.dashaSandhi.label}
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      {summary
                        ? `${summary.ashtakuta.totalScore}/${summary.ashtakuta.maxScore}`
                        : "—"}
                    </td>
                    <td>
                      {entry.contact.phone || "—"}
                      {entry.contact.contactPerson ? (
                        <>
                          <br />
                          {entry.contact.contactPerson}
                        </>
                      ) : null}
                      {entry.contact.sourceCenter ? (
                        <>
                          <br />
                          {entry.contact.sourceCenter}
                          {entry.contact.referenceId ? ` (${entry.contact.referenceId})` : ""}
                        </>
                      ) : null}
                    </td>
                    <td>{statusMeta.label}</td>
                    <td>
                      {entry.parentNotes ? `Family: ${entry.parentNotes}` : ""}
                      {entry.parentNotes && entry.astrologerRemarks ? <br /> : null}
                      {entry.astrologerRemarks ? `Astro: ${entry.astrologerRemarks}` : ""}
                      {!entry.parentNotes && !entry.astrologerRemarks ? "—" : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
