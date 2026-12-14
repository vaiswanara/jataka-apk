import { useState, useMemo, useEffect, useRef, type FormEvent } from "react";
import {
  Code2,
  Download,
  Settings,
  Search,
  Users,
  User,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { importMatchProfileFromUrl, syncAllMatchProfiles } from "../lib/remotePresets";
import { cityByKey, getAllCities, type City } from "../engine/cities";
import { calculateJataka, type DetailedPlanetPosition, type MahadashaPeriod } from "../lib/jataka";
import { readAppSettings, formatRashiName } from "../lib/settings";
import { birthUtcOffsetHours, utcOffsetHours } from "../lib/format";
import { calculateAge, NAKSHATRA_NAMES } from "../lib/ashtakuta";
import SouthIndianKundali from "./SouthIndianKundali";
import MapLocationModal from "./MapLocationModal";
import BirthDetailsModal from "./BirthDetailsModal";
import GotraAutocomplete from "./GotraAutocomplete";
import { evaluateGotraPravaraMatch } from "../lib/gotra";
import {
  evaluateDashaSandhi,
  evaluatePaapaSamyam,
} from "../lib/papaSamyamDashaSandhi";
import { type AppPageId } from "./Sidebar";
import FinderBhavaSettings from "./FinderBhavaSettings";
import FinderCustomRuleSettings from "./FinderCustomRuleSettings";
import MatchFinderProfileManager from "./MatchFinderProfileManager";
import MatchFinderBatchView from "./MatchFinderBatchView";
import AnalyzerTopicManager from "./AnalyzerTopicManager";
import {
  readBirthProfiles,
  saveBirthProfile,
  deleteBirthProfile,
  PROFILES_CHANGE_EVENT,
  type BirthProfile,
} from "../lib/profiles";
import {
  BUILTIN_MATCH_PROFILES,
  DEFAULT_KUJA_DOSHA_CONFIG,
  DEFAULT_MARRIAGE_RULES,
  addMatchTopic,
  evaluateAllMatchConditions,
  KUJA_DOSHA_HOUSES,
  readActiveMatchProfileId,
  readActiveMatchTopicId,
  readMatchProfiles,
  readMatchTopics,
  writeActiveMatchProfileId,
  writeActiveMatchTopicId,
  writeMatchProfiles,
  writeMatchTopics,
  type ConditionTargetScope,
  type EnabledKutaMap,
  type KujaDoshaConfig,
  type MatchMarriageRules,
  type MatchProfile,
  type MatchTopic,
  type PersonCalculatedData,
} from "../lib/matchConditions";
import type { BhavaSelections } from "../lib/sunriseBhavaRules";
import type { ResultCardPolarity } from "../lib/jatakaExtendedConditions";
import {
  readCustomRules,
  writeCustomRules,
  type FinderCustomRule,
} from "../lib/sunriseCustomRules";
import { previewFinderCustomRule } from "../lib/sunriseMuhurtha";
import "../styles/jataka.css";
import "../styles/sunriseMuhurtha.css";
import "../styles/matchFinder.css";

// South Indian Chart SVG Icon
function SouthIndianChartIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="2" />
      <rect x="7.5" y="7.5" width="9" height="9" />
      <line x1="7.5" y1="2" x2="7.5" y2="7.5" />
      <line x1="16.5" y1="2" x2="16.5" y2="7.5" />
      <line x1="7.5" y1="16.5" x2="7.5" y2="22" />
      <line x1="16.5" y1="16.5" x2="16.5" y2="22" />
      <line x1="2" y1="7.5" x2="7.5" y2="7.5" />
      <line x1="16.5" y1="7.5" x2="22" y2="7.5" />
      <line x1="2" y1="16.5" x2="7.5" y2="16.5" />
      <line x1="16.5" y1="16.5" x2="22" y2="16.5" />
    </svg>
  );
}

export interface PersonMatchData {
  id: string;
  name: string;
  gender: string;
  date: string;
  time: string;
  cityKey: string;
  category?: string;
  notes?: string;
  manualCoords: boolean;
  placeName: string;
  latitude: number;
  longitude: number;
  timezoneOffset: number;
  gotram?: string;
  gotraId?: string;
}

export type SavedBirthProfile = BirthProfile;

function displayBirthDate(date: string): string {
  const [year, month, day] = date.split("-");
  return year && month && day ? `${day}-${month}-${year}` : date;
}

export function toPersonMatchData(p: BirthProfile): PersonMatchData {
  const city = p.cityKey ? cityByKey(p.cityKey) : undefined;
  return {
    id: p.id,
    name: p.name,
    gender: p.gender,
    date: p.date,
    time: p.time,
    cityKey: p.cityKey || "bengaluru",
    category: p.category,
    notes: p.notes,
    manualCoords: Boolean(p.manualCoords),
    placeName: p.placeName || city?.name || "Bengaluru",
    latitude: p.latitude ?? city?.latitude ?? 12.9716,
    longitude: p.longitude ?? city?.longitude ?? 77.5946,
    timezoneOffset: p.timezoneOffset ?? 5.5,
  };
}

export interface CalculatedMatchPerson {
  name?: string;
  gender?: string;
  timezoneOffset?: number;
  nakshatraIndex?: number;
  nakshatraName?: string;
  rashiIndex?: number;
  rashiName?: string;
  d1RasiMap?: Record<number, DetailedPlanetPosition[]>;
  ascendantRasiIndex?: number;
  d9NavamshaMap?: Record<number, DetailedPlanetPosition[]>;
  ascendantNavamshaRasiIndex?: number;
  moonNavamshaRasiIndex?: number;
  moonNavamshaRasiName?: string;
  pada?: number;
  nakshatraPada?: string;
  planets?: DetailedPlanetPosition[];
  mahadashas?: MahadashaPeriod[];
  error?: string;
}

function calculatePersonMatch(person: PersonMatchData): CalculatedMatchPerson {
  try {
    const [y, m, d] = person.date.split("-").map(Number);
    const [h, min, s] = (person.time || "12:00:00").split(":").map(Number);
    const timezoneOffset = birthUtcOffsetHours(
      person.date,
      person.time || "12:00:00",
      cityByKey(person.cityKey).timeZone,
      person.manualCoords ? person.timezoneOffset : undefined,
    );
    const userAyanamsha = readAppSettings().ayanamsha ?? 1;
    const res = calculateJataka({
      year: y,
      month: m,
      day: d,
      hour: h || 0,
      minute: min || 0,
      second: s || 0,
      tzOffsetHours: timezoneOffset,
      latitude: person.latitude,
      longitude: person.longitude,
      ayanamsha: userAyanamsha,
    });
    const nakshatraIndex = res.moonPosition.nakshatraIndex;
    const rashiIndex = res.moonPosition.rasiIndex;
    const nakshatraName = NAKSHATRA_NAMES[nakshatraIndex] || res.moonPosition.nakshatraName;
    const pada = res.moonPosition.pada || 1;
    const nakshatraPada = res.moonPosition.nakshatraPada || `${nakshatraName}-${pada}`;
    return {
      name: person.name,
      gender: person.gender,
      timezoneOffset,
      nakshatraIndex,
      nakshatraName,
      rashiIndex,
      rashiName: formatRashiName(rashiIndex),
      d1RasiMap: res.d1RasiMap,
      ascendantRasiIndex: res.ascendant.rasiIndex,
      d9NavamshaMap: res.d9NavamshaMap,
      ascendantNavamshaRasiIndex: res.ascendant.navamshaRasiIndex,
      moonNavamshaRasiIndex: res.moonPosition.navamshaRasiIndex ?? 0,
      moonNavamshaRasiName: res.moonPosition.navamshaRasiName,
      pada,
      nakshatraPada,
      planets: res.planets,
      mahadashas: res.mahadashas,
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to calculate birth chart." };
  }
}

interface MatchFinderPageProps {
  theme?: "light" | "dark";
  onOpenSidebar?: () => void;
  onNavigatePage?: (pageId: AppPageId) => void;
  onOpenRuleStudio?: () => void;
}

const KUTA_METADATA: { key: keyof EnabledKutaMap; label: string; maxPts: number }[] = [
  { key: "Nadi", label: "Nadi", maxPts: 8 },
  { key: "Rashi", label: "Bhakoota / Rashi", maxPts: 7 },
  { key: "Gana", label: "Gana", maxPts: 6 },
  { key: "Maitri", label: "Graha Maitri", maxPts: 5 },
  { key: "Yoni", label: "Yoni", maxPts: 4 },
  { key: "Tara", label: "Dina / Tara", maxPts: 3 },
  { key: "Vashya", label: "Vashya", maxPts: 2 },
  { key: "Varna", label: "Varna", maxPts: 1 },
  { key: "Rajju", label: "Rajju", maxPts: 0 },
  { key: "Vedha", label: "Vedha", maxPts: 0 },
  { key: "Mahendra", label: "Mahendra", maxPts: 0 },
  { key: "StreeDeergha", label: "Stree-Deergha", maxPts: 0 },
];

export default function MatchFinderPage({
  theme = "light",
  onOpenSidebar,
  onNavigatePage,
  onOpenRuleStudio,
}: MatchFinderPageProps) {
  const defaultCityKey = useMemo(() => {
    try {
      return readAppSettings().defaultCityKey || "bengaluru";
    } catch {
      return "bengaluru";
    }
  }, []);

  const bengaluruCity = cityByKey(defaultCityKey || "bengaluru");

  // Persons State
  const [bride, setBride] = useState<PersonMatchData>({
    id: "bride-default",
    name: "Bride",
    gender: "Female",
    date: "1998-07-20",
    time: "14:30:00",
    cityKey: bengaluruCity.key,
    manualCoords: false,
    placeName: bengaluruCity.name,
    latitude: bengaluruCity.latitude,
    longitude: bengaluruCity.longitude,
    timezoneOffset: 5.5,
  });

  const [groom, setGroom] = useState<PersonMatchData>({
    id: "groom-default",
    name: "Groom",
    gender: "Male",
    date: "1995-11-12",
    time: "10:15:00",
    cityKey: bengaluruCity.key,
    manualCoords: false,
    placeName: bengaluruCity.name,
    latitude: bengaluruCity.latitude,
    longitude: bengaluruCity.longitude,
    timezoneOffset: 5.5,
  });

  // Topic Management State (replacing fixed Target Scope)
  const [topics, setTopics] = useState<MatchTopic[]>(readMatchTopics);
  const [activeTopicId, setActiveTopicId] = useState<string>(() => readActiveMatchTopicId(readMatchTopics()));
  const topicManagerRef = useRef<HTMLDialogElement>(null);
  const activeTopic = topics.find((t) => t.id === activeTopicId) ?? topics[0];
  const targetScope: ConditionTargetScope = activeTopic?.scope ?? "both";

  // Profile Management State (per Topic, Muhurtha Finder / Jataka Analyzer style)
  const [profiles, setProfiles] = useState<MatchProfile[]>(() => readMatchProfiles(activeTopicId));
  const [activeProfileId, setActiveProfileId] = useState<string>(() =>
    readActiveMatchProfileId(readMatchProfiles(activeTopicId), activeTopicId),
  );
  const [isProfileManagerOpen, setIsProfileManagerOpen] = useState(false);

  // Synchronize profiles if updated externally (e.g. from Settings Backup Restore)
  useEffect(() => {
    const handleProfilesChanged = () => {
      const nextTopics = readMatchTopics();
      setTopics(nextTopics);
      const list = readMatchProfiles(activeTopicId);
      setProfiles(list);
      const activeId = readActiveMatchProfileId(list, activeTopicId);
      setActiveProfileId(activeId);
      const found = list.find((p) => p.id === activeId) || list[0];
      if (found) {
        setMarriageRules(found.rules);
        setBrideBhavaRules(found.brideBhavaRules || {});
        setGroomBhavaRules(found.groomBhavaRules || {});
        setBothBhavaRules(found.bothBhavaRules || {});
        if (found.customRules) setCustomRules(found.customRules);
        setRulePolarity(found.rulePolarity || {});
      }
    };
    window.addEventListener("ejataka-match-profiles-changed", handleProfilesChanged);
    window.addEventListener("ejataka-remote-presets-updated", handleProfilesChanged);
    window.addEventListener("storage", handleProfilesChanged);
    return () => {
      window.removeEventListener("ejataka-match-profiles-changed", handleProfilesChanged);
      window.removeEventListener("ejataka-remote-presets-updated", handleProfilesChanged);
      window.removeEventListener("storage", handleProfilesChanged);
    };
  }, []);

  // Settings Dialog Ref (Muhurtha Finder style)
  const settingsDialogRef = useRef<HTMLDialogElement>(null);
  const [dialogTargetTab, setDialogTargetTab] = useState<ConditionTargetScope>("both");
  const [conditionSearchQuery, setConditionSearchQuery] = useState("");
  const [conditionActiveOnly, setConditionActiveOnly] = useState(false);
  const [sutraAppliedMsg, setSutraAppliedMsg] = useState("");

  const applyMatch3PillarSutra = (label: string, house: number, karaka: string, karakaIdx: number) => {
    const mergeRule = (
      prev: BhavaSelections,
      key: string,
      addHouses: number[],
    ): BhavaSelections[string] => {
      const existing = prev[key]?.enabled ? prev[key].houses : [];
      const merged = Array.from(new Set([...existing, ...addHouses])).sort((a, b) => a - b);
      return { enabled: true, houses: merged };
    };
    const setter =
      dialogTargetTab === "both"
        ? setBothBhavaRules
        : dialogTargetTab === "bride"
          ? setBrideBhavaRules
          : setGroomBhavaRules;
    setter((prev) => ({
      ...prev,
      "placement:Malefics:exclude": mergeRule(prev, "placement:Malefics:exclude", [house]),
      "aspect:Malefics:exclude": mergeRule(prev, "aspect:Malefics:exclude", [house]),
      [`lord_placement:${house}:exclude`]: mergeRule(prev, `lord_placement:${house}:exclude`, [6, 8, 12]),
      "avastha:lord:neecha": mergeRule(prev, "avastha:lord:neecha", [house]),
      "avastha:lord:combust": mergeRule(prev, "avastha:lord:combust", [house]),
      [`placement:${karaka}:exclude`]: mergeRule(prev, `placement:${karaka}:exclude`, [6, 8, 12]),
      "avastha:planet:neecha": mergeRule(prev, "avastha:planet:neecha", [karakaIdx]),
      ...(karakaIdx >= 3 && karakaIdx <= 7
        ? { "avastha:planet:combust": mergeRule(prev, "avastha:planet:combust", [karakaIdx]) }
        : {}),
    }));
    const targetName = dialogTargetTab === "both" ? "Both" : dialogTargetTab === "bride" ? "Bride" : "Groom";
    setSutraAppliedMsg(`Applied ${label} 3-Pillar Sutra to ${targetName}!`);
  };

  // Initialize rules from active profile
  const initialActiveProfile = useMemo(() => {
    const list = readMatchProfiles();
    const activeId = readActiveMatchProfileId(list);
    return list.find((p) => p.id === activeId) || list[0] || BUILTIN_MATCH_PROFILES[0];
  }, []);

  // Separate Bhava Rules for Bride, Groom, and Both
  const [brideBhavaRules, setBrideBhavaRules] = useState<BhavaSelections>(
    () => initialActiveProfile.brideBhavaRules || {},
  );
  const [groomBhavaRules, setGroomBhavaRules] = useState<BhavaSelections>(
    () => initialActiveProfile.groomBhavaRules || {},
  );
  const [bothBhavaRules, setBothBhavaRules] = useState<BhavaSelections>(
    () => initialActiveProfile.bothBhavaRules || {},
  );

  // Marriage Rules State
  const [marriageRules, setMarriageRules] = useState<MatchMarriageRules>(
    () => initialActiveProfile.rules || DEFAULT_MARRIAGE_RULES,
  );

  // Custom Rules State (Muhurtha Engine)
  const [customRules, setCustomRules] = useState<FinderCustomRule[]>(
    () => initialActiveProfile.customRules || readCustomRules(),
  );
  const [rulePolarity, setRulePolarity] = useState<Record<string, ResultCardPolarity>>(
    () => initialActiveProfile.rulePolarity || {},
  );

  // Snapshot of conditions to revert when Cancel is clicked
  const [conditionsSnapshot, setConditionsSnapshot] = useState<{
    marriageRules: MatchMarriageRules;
    brideBhavaRules: BhavaSelections;
    groomBhavaRules: BhavaSelections;
    bothBhavaRules: BhavaSelections;
    customRules: FinderCustomRule[];
    rulePolarity: Record<string, ResultCardPolarity>;
    activeProfileId: string;
  } | null>(null);

  // Controlled dialog state
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Synchronize modal state with dialog element
  useEffect(() => {
    if (isSettingsOpen && settingsDialogRef.current) {
      if (!settingsDialogRef.current.open) {
        try {
          settingsDialogRef.current.showModal();
        } catch {
          settingsDialogRef.current.setAttribute("open", "");
        }
      }
    }
  }, [isSettingsOpen]);

  // Global escape key listener when settings dialog is open
  useEffect(() => {
    if (!isSettingsOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        cancelSettingsDialog();
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isSettingsOpen, conditionsSnapshot]);

  const openSettingsDialog = () => {
    setConditionsSnapshot({
      marriageRules: JSON.parse(JSON.stringify(marriageRules)),
      brideBhavaRules: JSON.parse(JSON.stringify(brideBhavaRules)),
      groomBhavaRules: JSON.parse(JSON.stringify(groomBhavaRules)),
      bothBhavaRules: JSON.parse(JSON.stringify(bothBhavaRules)),
      customRules: JSON.parse(JSON.stringify(customRules)),
      rulePolarity: JSON.parse(JSON.stringify(rulePolarity)),
      activeProfileId,
    });
    setDialogTargetTab(targetScope);
    setIsSettingsOpen(true);
  };

  const cancelSettingsDialog = () => {
    if (conditionsSnapshot) {
      setMarriageRules(conditionsSnapshot.marriageRules);
      setBrideBhavaRules(conditionsSnapshot.brideBhavaRules);
      setGroomBhavaRules(conditionsSnapshot.groomBhavaRules);
      setBothBhavaRules(conditionsSnapshot.bothBhavaRules);
      setCustomRules(conditionsSnapshot.customRules);
      setRulePolarity(conditionsSnapshot.rulePolarity);
      setActiveProfileId(conditionsSnapshot.activeProfileId);
    }
    setIsSettingsOpen(false);
    if (settingsDialogRef.current?.open) {
      try {
        settingsDialogRef.current.close();
      } catch {
        settingsDialogRef.current.removeAttribute("open");
      }
    }
  };

  const applySettingsDialog = () => {
    // Persist changes directly to active profile (fallback to first profile / default if not found)
    const targetId = profiles.some((p) => p.id === activeProfileId)
      ? activeProfileId
      : profiles[0]?.id || "default";
    const updated = profiles.map((p) =>
      p.id === targetId
        ? {
          ...p,
          rules: marriageRules,
          brideBhavaRules,
          groomBhavaRules,
          bothBhavaRules,
          customRules,
          rulePolarity,
        }
        : p,
    );
    setProfiles(updated);
    writeMatchProfiles(updated, activeTopicId);
    writeActiveMatchProfileId(targetId, activeTopicId);
    setActiveProfileId(targetId);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("ejataka-match-profiles-changed"));
    }

    setIsSettingsOpen(false);
    if (settingsDialogRef.current?.open) {
      try {
        settingsDialogRef.current.close();
      } catch {
        settingsDialogRef.current.removeAttribute("open");
      }
    }
  };

  const handleSelectTopic = (nextTopicId: string) => {
    setActiveTopicId(nextTopicId);
    writeActiveMatchTopicId(nextTopicId);
    const nextList = readMatchProfiles(nextTopicId);
    const nextProfId = readActiveMatchProfileId(nextList, nextTopicId);
    setProfiles(nextList);
    setActiveProfileId(nextProfId);
    const found = nextList.find((p) => p.id === nextProfId) || nextList[0];
    if (found) {
      setMarriageRules(JSON.parse(JSON.stringify(found.rules)));
      setBrideBhavaRules(JSON.parse(JSON.stringify(found.brideBhavaRules || {})));
      setGroomBhavaRules(JSON.parse(JSON.stringify(found.groomBhavaRules || {})));
      setBothBhavaRules(JSON.parse(JSON.stringify(found.bothBhavaRules || {})));
      setCustomRules(JSON.parse(JSON.stringify(found.customRules || [])));
      setRulePolarity(JSON.parse(JSON.stringify(found.rulePolarity || {})));
    }
  };

  const mfSharedImportDialog = useRef<HTMLDialogElement>(null);
  const [mfPendingImportUrl, setMfPendingImportUrl] = useState<string | null>(null);
  const [mfImportTargetTopicId, setMfImportTargetTopicId] = useState<string>("general");
  const [mfImportNewTopicName, setMfImportNewTopicName] = useState("");
  const [mfImportingSharedUrl, setMfImportingSharedUrl] = useState(false);
  const [mfImportSharedError, setMfImportSharedError] = useState("");
  const [mfSyncStatusMsg, setMfSyncStatusMsg] = useState("");

  function clearMfSharedUrlParam() {
    const params = new URLSearchParams(window.location.search);
    if (!params.has("profileUrl")) return;
    params.delete("profileUrl");
    const nextQuery = params.toString();
    const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash}`;
    window.history.replaceState(null, "", nextUrl);
  }

  function closeMfSharedImportDialog() {
    mfSharedImportDialog.current?.close();
    setMfPendingImportUrl(null);
    setMfImportNewTopicName("");
    setMfImportSharedError("");
    clearMfSharedUrlParam();
  }

  async function confirmMfSharedUrlImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mfPendingImportUrl || mfImportingSharedUrl) return;
    let targetId = mfImportTargetTopicId;
    let targetLabel = topics.find((t) => t.id === targetId)?.label ?? "General";

    if (targetId === "__new__") {
      const trimmedName = mfImportNewTopicName.trim();
      if (!trimmedName) {
        setMfImportSharedError("Enter a name for the new topic.");
        return;
      }
      if (topics.some((t) => t.label.toLowerCase() === trimmedName.toLowerCase())) {
        setMfImportSharedError("A topic with that name already exists.");
        return;
      }
      const created = addMatchTopic(topics, trimmedName);
      setTopics(created.topics);
      targetId = created.topic.id;
      targetLabel = created.topic.label;
    }

    setMfImportingSharedUrl(true);
    setMfImportSharedError("");
    try {
      const res = await importMatchProfileFromUrl(mfPendingImportUrl, targetId);
      const nextList = readMatchProfiles(res.topicId);
      setActiveTopicId(res.topicId);
      writeActiveMatchTopicId(res.topicId);
      setProfiles(nextList);
      setActiveProfileId(res.profileId);
      writeActiveMatchProfileId(res.profileId, res.topicId);
      const found = nextList.find((p) => p.id === res.profileId);
      if (found) {
        setMarriageRules(JSON.parse(JSON.stringify(found.rules)));
        setBrideBhavaRules(JSON.parse(JSON.stringify(found.brideBhavaRules || {})));
        setGroomBhavaRules(JSON.parse(JSON.stringify(found.groomBhavaRules || {})));
        setBothBhavaRules(JSON.parse(JSON.stringify(found.bothBhavaRules || {})));
        if (found.customRules) setCustomRules(JSON.parse(JSON.stringify(found.customRules)));
      }
      setMfSyncStatusMsg(`✓ Imported "${res.label}" into ${targetLabel}`);
      setTimeout(() => setMfSyncStatusMsg(""), 4000);
      closeMfSharedImportDialog();
    } catch (err) {
      setMfImportSharedError(err instanceof Error ? err.message : "Failed to import profile URL.");
    } finally {
      setMfImportingSharedUrl(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedUrl = params.get("profileUrl");
    if (!sharedUrl) return;
    const nonPresetTopics = readMatchTopics().filter((t) => t.id !== "preset");
    setMfPendingImportUrl(sharedUrl);
    setMfImportTargetTopicId(nonPresetTopics.find((t) => t.id === "general")?.id ?? nonPresetTopics[0]?.id ?? "__new__");
    setMfImportNewTopicName("");
    setMfImportSharedError("");
    mfSharedImportDialog.current?.showModal();
  }, []);

  // Profile selection and management handlers (identical to Muhurtha Finder)
  const handleSelectProfile = (profileId: string) => {
    setActiveProfileId(profileId);
    writeActiveMatchProfileId(profileId, activeTopicId);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("ejataka-match-profiles-changed"));
    }
    const found = profiles.find((p) => p.id === profileId);
    if (found) {
      setMarriageRules(JSON.parse(JSON.stringify(found.rules)));
      if (found.brideBhavaRules) setBrideBhavaRules(JSON.parse(JSON.stringify(found.brideBhavaRules)));
      if (found.groomBhavaRules) setGroomBhavaRules(JSON.parse(JSON.stringify(found.groomBhavaRules)));
      if (found.bothBhavaRules) setBothBhavaRules(JSON.parse(JSON.stringify(found.bothBhavaRules)));
      if (found.customRules) setCustomRules(JSON.parse(JSON.stringify(found.customRules)));
      setRulePolarity(JSON.parse(JSON.stringify(found.rulePolarity || {})));
    }
  };

  const handleAddProfile = (name: string, copyFromId: string) => {
    if (activeTopicId === "preset") return;
    const sourceProfile = profiles.find((p) => p.id === copyFromId) || profiles[0];
    const newProfile: MatchProfile = {
      id: `custom-profile-${Date.now()}`,
      name,
      description: `Custom profile based on ${sourceProfile?.name || "Standard"}`,
      isBuiltIn: false,
      rules: JSON.parse(JSON.stringify(sourceProfile?.rules || DEFAULT_MARRIAGE_RULES)),
      brideBhavaRules: JSON.parse(JSON.stringify(sourceProfile?.brideBhavaRules || brideBhavaRules || {})),
      groomBhavaRules: JSON.parse(JSON.stringify(sourceProfile?.groomBhavaRules || groomBhavaRules || {})),
      bothBhavaRules: JSON.parse(JSON.stringify(sourceProfile?.bothBhavaRules || bothBhavaRules || {})),
      customRules: JSON.parse(JSON.stringify(sourceProfile?.customRules || customRules || [])),
      rulePolarity: JSON.parse(JSON.stringify(sourceProfile?.rulePolarity || rulePolarity || {})),
    };
    const updated = [...profiles, newProfile];
    setProfiles(updated);
    writeMatchProfiles(updated, activeTopicId);
    setActiveProfileId(newProfile.id);
    writeActiveMatchProfileId(newProfile.id, activeTopicId);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("ejataka-match-profiles-changed"));
    }
    setMarriageRules(newProfile.rules);
    setBrideBhavaRules(newProfile.brideBhavaRules || {});
    setGroomBhavaRules(newProfile.groomBhavaRules || {});
    setBothBhavaRules(newProfile.bothBhavaRules || {});
    if (newProfile.customRules) setCustomRules(newProfile.customRules);
    setRulePolarity(newProfile.rulePolarity || {});
  };

  const handleUpdateProfiles = (updatedProfiles: MatchProfile[]) => {
    setProfiles(updatedProfiles);
    writeMatchProfiles(updatedProfiles, activeTopicId);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("ejataka-match-profiles-changed"));
    }
  };

  const handleDeleteProfile = (id: string) => {
    const target = profiles.find((p) => p.id === id);
    if (activeTopicId === "preset" || id === "default" || id === "standard-chintamani" || target?.isBuiltIn) return;
    const updated = profiles.filter((p) => p.id !== id);
    setProfiles(updated);
    writeMatchProfiles(updated, activeTopicId);
    if (activeProfileId === id) {
      const fallback = updated[0];
      const fallbackId = fallback?.id || "default";
      setActiveProfileId(fallbackId);
      writeActiveMatchProfileId(fallbackId, activeTopicId);
      if (fallback) {
        setMarriageRules(fallback.rules);
        setBrideBhavaRules(fallback.brideBhavaRules || {});
        setGroomBhavaRules(fallback.groomBhavaRules || {});
        setBothBhavaRules(fallback.bothBhavaRules || {});
        if (fallback.customRules) setCustomRules(fallback.customRules);
        setRulePolarity(fallback.rulePolarity || {});
      }
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("ejataka-match-profiles-changed"));
    }
  };

  const handleImportProfile = (importedProfile: MatchProfile) => {
    if (activeTopicId === "preset") return;
    const updated = [...profiles, importedProfile];
    setProfiles(updated);
    writeMatchProfiles(updated, activeTopicId);
    setActiveProfileId(importedProfile.id);
    writeActiveMatchProfileId(importedProfile.id, activeTopicId);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("ejataka-match-profiles-changed"));
    }
    setMarriageRules(importedProfile.rules);
    setBrideBhavaRules(importedProfile.brideBhavaRules || {});
    setGroomBhavaRules(importedProfile.groomBhavaRules || {});
    setBothBhavaRules(importedProfile.bothBhavaRules || {});
    if (importedProfile.customRules) setCustomRules(importedProfile.customRules);
    setRulePolarity(importedProfile.rulePolarity || {});
  };

  // Edit Person Details Modal State (Exact MarriageMatchingPage match)
  const [activeModal, setActiveModal] = useState<"bride" | "groom" | null>(null);
  const [chartModalTarget, setChartModalTarget] = useState<"bride" | "groom" | null>(null);
  const [chartDivision, setChartDivision] = useState<"D1" | "D9">("D1");
  const [modalTab, setModalTab] = useState<"manual" | "saved">("manual");
  const [modalMessage, setModalMessage] = useState("");
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);

  // Draft state inside edit modal
  const [draftName, setDraftName] = useState("");
  const [draftGotram, setDraftGotram] = useState("");
  const [draftGotraId, setDraftGotraId] = useState<string | undefined>(undefined);

  const gotraMatch = useMemo(
    () =>
      evaluateGotraPravaraMatch(
        bride.gotraId,
        bride.gotram,
        groom.gotraId,
        groom.gotram,
      ),
    [bride.gotraId, bride.gotram, groom.gotraId, groom.gotram],
  );
  const [draftGender, setDraftGender] = useState("Female");
  const [draftCategory, setDraftCategory] = useState("marriage");
  const [draftNotes, setDraftNotes] = useState("");
  const [draftDate, setDraftDate] = useState("");
  const [draftTime, setDraftTime] = useState("");
  const [draftCityKey, setDraftCityKey] = useState(defaultCityKey);
  const [draftShowManualCoords, setDraftShowManualCoords] = useState(false);
  const [isCoordsSectionOpen, setIsCoordsSectionOpen] = useState(false);
  const [draftManualPlaceName, setDraftManualPlaceName] = useState("");
  const [draftManualLat, setDraftManualLat] = useState(0);
  const [draftManualLon, setDraftManualLon] = useState(0);
  const [draftManualTzOffset, setDraftManualTzOffset] = useState(5.5);

  const [savedProfiles, setSavedProfiles] = useState<BirthProfile[]>(readBirthProfiles);
  const [resultFilter, setResultFilter] = useState<
    "all" | "pass" | "fail" | "ignored" | "favourable" | "challenging" | "neutral"
  >("all");
  const [copySuccess, setCopySuccess] = useState(false);

  // Sync saved profiles in real-time when changed in Profiles page or other views
  useEffect(() => {
    const handleProfilesChange = () => setSavedProfiles(readBirthProfiles());
    window.addEventListener(PROFILES_CHANGE_EVENT, handleProfilesChange);
    window.addEventListener("storage", handleProfilesChange);
    return () => {
      window.removeEventListener(PROFILES_CHANGE_EVENT, handleProfilesChange);
      window.removeEventListener("storage", handleProfilesChange);
    };
  }, []);

  // Matching Mode: "single" (1:1 Pair) or "batch" (1:Many Screening)
  const [matchMode, setMatchMode] = useState<"single" | "batch">("single");
  const [anchorRole, setAnchorRole] = useState<"bride" | "groom">("bride");

  // Candidates for opposite gender strictly from the 'marriage' (Matchmaking) category
  const candidateProfiles = useMemo<PersonMatchData[]>(() => {
    const targetGender = anchorRole === "bride" ? "Male" : "Female";
    const filtered = savedProfiles
      .filter((p) => {
        const matchesGender = (p.gender || "Male").toLowerCase() === targetGender.toLowerCase();
        const cat = (p.category || "").toLowerCase();
        const isMatchmaking = cat === "marriage" || cat === "matchmaking";
        return matchesGender && isMatchmaking;
      })
      .map(toPersonMatchData);

    return filtered;
  }, [savedProfiles, anchorRole]);

  const currentCandidateIdx = useMemo(() => {
    const target = anchorRole === "bride" ? groom : bride;
    const idx = candidateProfiles.findIndex(
      (c) =>
        (c.id && target.id && c.id === target.id) ||
        c.name.trim().toLowerCase() === target.name.trim().toLowerCase(),
    );
    return idx;
  }, [candidateProfiles, anchorRole, bride.id, bride.name, groom.id, groom.name]);

  const handleNavigateCandidate = (direction: -1 | 1) => {
    if (!candidateProfiles.length) return;
    let nextIdx = currentCandidateIdx + direction;
    if (currentCandidateIdx === -1) {
      nextIdx = direction === 1 ? 0 : candidateProfiles.length - 1;
    }
    if (nextIdx < 0 || nextIdx >= candidateProfiles.length) return;
    const targetCandidate = candidateProfiles[nextIdx];
    if (anchorRole === "bride") {
      setGroom(targetCandidate);
    } else {
      setBride(targetCandidate);
    }
  };

  const handleInspectCandidateFromBatch = (candidate: PersonMatchData) => {
    if (anchorRole === "bride") {
      setGroom(candidate);
    } else {
      setBride(candidate);
    }
    setMatchMode("single");
  };

  const handleDetailedCandidate = (candidate: PersonMatchData) => {
    const activeBride = anchorRole === "bride" ? bride : candidate;
    const activeGroom = anchorRole === "bride" ? candidate : groom;

    const pair = {
      bride: activeBride,
      groom: activeGroom,
    };

    try {
      sessionStorage.setItem("ejataka-active-matching-pair", JSON.stringify(pair));
    } catch { }

    window.dispatchEvent(new CustomEvent("ejataka-matching-pair-changed", { detail: pair }));

    if (onNavigatePage) {
      onNavigatePage("matching");
    } else {
      const url = new URL(window.location.href);
      url.searchParams.set("page", "matching");
      window.history.pushState(null, "", url.toString());
      window.dispatchEvent(new PopStateEvent("popstate"));
    }
  };

  useEffect(() => {
    if (!copySuccess) return;
    const t = setTimeout(() => setCopySuccess(false), 2500);
    return () => clearTimeout(t);
  }, [copySuccess]);

  // Calculations
  const brideCalc = useMemo(() => calculatePersonMatch(bride), [bride]);
  const groomCalc = useMemo(() => calculatePersonMatch(groom), [groom]);
  const hasValidCharts = Boolean(
    !brideCalc.error && !groomCalc.error && brideCalc.planets && groomCalc.planets,
  );

  const paapaSamyam = useMemo(() => {
    if (
      brideCalc.error ||
      groomCalc.error ||
      !brideCalc.planets ||
      !groomCalc.planets ||
      brideCalc.ascendantRasiIndex === undefined ||
      groomCalc.ascendantRasiIndex === undefined
    ) {
      return null;
    }
    return evaluatePaapaSamyam(
      brideCalc.planets,
      brideCalc.ascendantRasiIndex,
      groomCalc.planets,
      groomCalc.ascendantRasiIndex,
    );
  }, [brideCalc, groomCalc]);

  const dashaSandhi = useMemo(() => {
    if (brideCalc.error || groomCalc.error || !brideCalc.mahadashas || !groomCalc.mahadashas) {
      return null;
    }
    return evaluateDashaSandhi(brideCalc.mahadashas, groomCalc.mahadashas);
  }, [brideCalc, groomCalc]);

  const brideAge = useMemo(() => calculateAge(bride.date), [bride.date]);
  const groomAge = useMemo(() => calculateAge(groom.date), [groom.date]);

  // Match Evaluation
  const evaluation = useMemo(() => {
    if (!hasValidCharts || !brideCalc.planets || !groomCalc.planets) return null;

    const brideData: PersonCalculatedData = {
      name: bride.name,
      gender: bride.gender,
      nakshatraIndex: brideCalc.nakshatraIndex!,
      rashiIndex: brideCalc.rashiIndex!,
      pada: brideCalc.pada!,
      ascendantRasiIndex: brideCalc.ascendantRasiIndex!,
      moonNavamshaRasiIndex: brideCalc.moonNavamshaRasiIndex!,
      planets: brideCalc.planets!,
    };

    const groomData: PersonCalculatedData = {
      name: groom.name,
      gender: groom.gender,
      nakshatraIndex: groomCalc.nakshatraIndex!,
      rashiIndex: groomCalc.rashiIndex!,
      pada: groomCalc.pada!,
      ascendantRasiIndex: groomCalc.ascendantRasiIndex!,
      moonNavamshaRasiIndex: groomCalc.moonNavamshaRasiIndex!,
      planets: groomCalc.planets!,
    };

    return evaluateAllMatchConditions(
      brideData,
      groomData,
      marriageRules,
      brideBhavaRules,
      groomBhavaRules,
      bothBhavaRules,
      targetScope,
      customRules,
      activeTopicId,
      rulePolarity,
    );
  }, [
    hasValidCharts,
    brideCalc,
    groomCalc,
    bride,
    groom,
    marriageRules,
    brideBhavaRules,
    groomBhavaRules,
    bothBhavaRules,
    targetScope,
    customRules,
    activeTopicId,
    rulePolarity,
  ]);

  // Modal handlers (exact implementation from MarriageMatchingPage)
  const openEditModal = (target: "bride" | "groom") => {
    const current = target === "bride" ? bride : groom;
    setActiveModal(target);
    setDraftName(current.name);
    setDraftGotram(current.gotram || "");
    setDraftGotraId(current.gotraId);
    setDraftGender(current.gender || (target === "bride" ? "Female" : "Male"));
    setDraftDate(current.date);
    setDraftTime(current.time);
    setDraftCityKey(current.cityKey);
    setDraftShowManualCoords(current.manualCoords);
    setIsCoordsSectionOpen(false);
    setDraftManualPlaceName(current.placeName);
    setDraftManualLat(current.latitude);
    setDraftManualLon(current.longitude);
    setDraftManualTzOffset(current.timezoneOffset);
    setDraftCategory("marriage");
    setDraftNotes("");
    setModalMessage("");
    setModalTab("manual");
  };

  const closeModal = () => {
    setActiveModal(null);
    setModalMessage("");
  };

  const startNewInModal = () => {
    setDraftName("");
    setDraftGotram("");
    setDraftGotraId(undefined);
    setDraftGender(activeModal === "bride" ? "Female" : "Male");
    setDraftDate(activeModal === "bride" ? "1998-01-01" : "1995-01-01");
    setDraftTime("12:00:00");
    setDraftCityKey(defaultCityKey);
    setDraftShowManualCoords(false);
    setDraftManualPlaceName(bengaluruCity.name);
    setDraftManualLat(bengaluruCity.latitude);
    setDraftManualLon(bengaluruCity.longitude);
    setDraftManualTzOffset(5.5);
    setModalMessage("Enter new details, then choose Save Profile or Apply.");
    setModalTab("manual");
  };

  const applyDetails = () => {
    if (!activeModal) return;
    const city = cityByKey(draftCityKey);
    let timezoneOffset: number;
    try {
      timezoneOffset = birthUtcOffsetHours(
        draftDate,
        draftTime || "12:00:00",
        city.timeZone,
        draftShowManualCoords ? draftManualTzOffset : undefined,
      );
    } catch (error) {
      setModalMessage(error instanceof Error ? error.message : "Check the birth date and time.");
      return;
    }

    const updated: PersonMatchData = {
      id: `${activeModal}-${Date.now()}`,
      name: draftName.trim() || (activeModal === "bride" ? "Bride" : "Groom"),
      gender: draftGender,
      date: draftDate,
      time: draftTime || "12:00:00",
      cityKey: draftCityKey,
      manualCoords: draftShowManualCoords,
      placeName: draftShowManualCoords ? draftManualPlaceName : city.name,
      latitude: draftShowManualCoords ? draftManualLat : city.latitude,
      longitude: draftShowManualCoords ? draftManualLon : city.longitude,
      timezoneOffset,
      gotram: draftGotram.trim() || undefined,
      gotraId: draftGotraId,
    };

    if (activeModal === "bride") setBride(updated);
    else setGroom(updated);

    closeModal();
  };

  const saveProfileInModal = () => {
    const trimmed = draftName.trim();
    if (!trimmed) {
      setModalMessage("Please enter a name before saving this profile.");
      return;
    }

    const city = cityByKey(draftCityKey);
    let timezoneOffset: number;
    try {
      timezoneOffset = birthUtcOffsetHours(
        draftDate,
        draftTime || "12:00:00",
        city.timeZone,
        draftShowManualCoords ? draftManualTzOffset : undefined,
      );
    } catch (error) {
      setModalMessage(error instanceof Error ? error.message : "Check the birth date and time.");
      return;
    }

    const newProfile: BirthProfile = {
      id: globalThis.crypto?.randomUUID?.() ?? `profile-${Date.now()}`,
      name: trimmed,
      gender: draftGender,
      category: draftCategory || "marriage",
      date: draftDate,
      time: draftTime || "12:00:00",
      cityKey: draftCityKey,
      manualCoords: draftShowManualCoords,
      placeName: draftShowManualCoords ? draftManualPlaceName : city.name,
      latitude: draftShowManualCoords ? draftManualLat : city.latitude,
      longitude: draftShowManualCoords ? draftManualLon : city.longitude,
      timezoneOffset,
      gotram: draftGotram.trim() || undefined,
      gotraId: draftGotraId,
      notes: draftNotes.trim() || undefined,
    };

    try {
      saveBirthProfile(newProfile);
      setSavedProfiles(readBirthProfiles());
      setModalMessage(`Saved ${trimmed}'s profile successfully under Matchmaking.`);
    } catch {
      setModalMessage("Could not save profile in local storage.");
    }
  };

  const loadSavedProfile = (profile: BirthProfile) => {
    setDraftName(profile.name);
    setDraftGender(profile.gender || (activeModal === "bride" ? "Female" : "Male"));
    setDraftDate(profile.date);
    setDraftTime(profile.time);
    setDraftCityKey(profile.cityKey);
    setDraftShowManualCoords(
      profile.manualCoords || cityByKey(profile.cityKey).key !== profile.cityKey,
    );
    setDraftManualPlaceName(profile.placeName || cityByKey(profile.cityKey).name);
    setDraftManualLat(profile.latitude ?? cityByKey(profile.cityKey).latitude);
    setDraftManualLon(profile.longitude ?? cityByKey(profile.cityKey).longitude);
    setDraftManualTzOffset(profile.timezoneOffset ?? 5.5);
    setModalMessage(`Loaded ${profile.name}'s details. Click Apply to calculate.`);
    setModalTab("manual");
  };

  const deleteSavedProfile = (profile: BirthProfile) => {
    if (!window.confirm(`Delete ${profile.name}'s saved profile?`)) return;
    try {
      deleteBirthProfile(profile.id);
      setSavedProfiles(readBirthProfiles());
      setModalMessage(`Deleted ${profile.name}'s profile.`);
    } catch {
      setModalMessage("Could not delete profile.");
    }
  };

  const filteredSavedProfiles = useMemo(() => {
    if (!activeModal) return [];
    const targetGender = activeModal === "bride" ? "female" : "male";
    return savedProfiles.filter((p) => (p.gender || "").toLowerCase() === targetGender);
  }, [activeModal, savedProfiles]);

  const allCitiesList: City[] = useMemo(() => getAllCities(), []);

  // Polarity tone helper matching Jataka Analyzer semantics
  const resolveMatchToneKey = (
    status: "pass" | "fail" | "warning" | "ignored",
    polarity?: ResultCardPolarity,
  ): "favourable" | "challenging" | "neutral" | null => {
    if (!polarity || status === "ignored" || status === "warning") return null;
    if (polarity === "favourable") return status === "pass" ? "favourable" : "neutral";
    if (polarity === "challenging") return status === "pass" ? "challenging" : "favourable";
    return "neutral";
  };

  const polarityCounts = useMemo(() => {
    const counts = { favourable: 0, challenging: 0, neutral: 0 };
    if (!evaluation) return counts;
    for (const cat of evaluation.categories) {
      for (const item of cat.items) {
        const key = resolveMatchToneKey(item.status, item.polarity);
        if (key) counts[key] += 1;
      }
    }
    return counts;
  }, [evaluation]);

  // Filtered categories
  const displayedCategories = useMemo(() => {
    if (!evaluation) return [];
    if (resultFilter === "all") return evaluation.categories;

    return evaluation.categories
      .map((cat) => ({
        ...cat,
        items:
          resultFilter === "pass"
            ? cat.items.filter((i) => i.status === "pass")
            : resultFilter === "fail"
              ? cat.items.filter((i) => i.status === "fail" || i.status === "warning")
              : resultFilter === "ignored"
                ? cat.items.filter((i) => i.status === "ignored")
                : cat.items.filter((i) => resolveMatchToneKey(i.status, i.polarity) === resultFilter),
      }))
      .filter((cat) => cat.items.length > 0);
  }, [evaluation, resultFilter]);

  const handleCopyShareLink = async () => {
    try {
      const url = window.location.href;
      await navigator.clipboard.writeText(url);
      setCopySuccess(true);
    } catch {
      // fallback
    }
  };

  const handleKutaToggle = (kutaKey: keyof EnabledKutaMap, enabled: boolean) => {
    setMarriageRules((prev) => ({
      ...prev,
      enabledKutas: {
        ...prev.enabledKutas,
        [kutaKey]: enabled,
      },
    }));
  };

  return (
    <div className={`match-finder-page ${theme}`}>
      <div className="match-finder-container">
        {/* Header with Dropdowns & Gear Icon */}
        <header className="match-finder-header">
          <div className="match-finder-title-group">
            <h1>
              <span>💞</span>
              <span>Match Finder</span>
            </h1>
            <p className="match-finder-subtitle">
              Comprehensive Vedic Compatibility &amp; Chart Conditions Engine
            </p>
          </div>

          <div className="match-finder-header-controls">
            {/* Matching Mode Switcher: 1:1 Pair vs 1:Many Batch */}
            <div className="mf-mode-toggle-group" role="group" aria-label="Matching Mode">
              <button
                type="button"
                className={`mf-mode-toggle-btn ${matchMode === "single" ? "active" : ""}`}
                onClick={() => setMatchMode("single")}
                title="Single Match: detailed 1-to-1 comparison"
              >
                <User size={14} aria-hidden="true" />
                <span>1 : 1 Pair</span>
              </button>
              <button
                type="button"
                className={`mf-mode-toggle-btn ${matchMode === "batch" ? "active" : ""}`}
                onClick={() => setMatchMode("batch")}
                title="Batch Screening: compare 1 person against multiple candidate profiles"
              >
                <Users size={14} aria-hidden="true" />
                <span>1 : Many Batch</span>
                {candidateProfiles.length > 0 && (
                  <span className="mf-mode-count">{candidateProfiles.length}</span>
                )}
              </button>
            </div>

            {/* Topic Dropdown (Both / Bride / Groom + Custom Topics) */}
            <label className="mf-control-field">
              <span className="mf-control-label">Topic</span>
              <select
                className="mf-control-select"
                value={activeTopicId}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "manage-topics") {
                    topicManagerRef.current?.showModal();
                    return;
                  }
                  handleSelectTopic(val);
                }}
                aria-label="Match Topic"
              >
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
                <option value="manage-topics">+ Manage Topics...</option>
              </select>
            </label>

            {/* Rules Profiles Dropdown */}
            <label className="mf-control-field">
              <span className="mf-control-label">Rules Profile</span>
              <select
                className="mf-control-select"
                value={activeProfileId}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "manage-profiles") {
                    setIsProfileManagerOpen(true);
                  } else {
                    handleSelectProfile(val);
                  }
                }}
                aria-label="Rules Profile"
                style={{ minWidth: "220px" }}
              >
                {(() => {
                  const ungrouped = profiles.filter((p) => !p.subCategory);
                  const groups = new Map<string, typeof profiles>();
                  for (const p of profiles) {
                    if (!p.subCategory) continue;
                    const arr = groups.get(p.subCategory) ?? [];
                    arr.push(p);
                    groups.set(p.subCategory, arr);
                  }
                  return (
                    <>
                      {ungrouped.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                      {Array.from(groups.entries()).map(([sub, items]) => (
                        <optgroup key={sub} label={sub}>
                          {items.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </optgroup>
                      ))}
                    </>
                  );
                })()}
                <option value="manage-profiles">⚙️ Manage Profiles...</option>
              </select>
            </label>

            {/* Gear Button: Opens Conditions Dialog (Muhurtha Finder style) */}
            {onOpenRuleStudio && (
              <button
                type="button"
                className="mf-gear-btn"
                onClick={onOpenRuleStudio}
                title="Custom Code"
                aria-label="Custom Code"
              >
                <Code2 size={19} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="mf-gear-btn"
              onClick={openSettingsDialog}
              title="Configure Conditions (Gear Settings)"
              aria-label="Configure Conditions"
            >
              <Settings size={20} aria-hidden="true" />
            </button>

            {/* Share Button */}
            <button
              type="button"
              className="mf-action-btn btn-share"
              onClick={handleCopyShareLink}
              title="Copy shareable link"
            >
              <span>{copySuccess ? "✓ Copied" : "🔗 Share"}</span>
            </button>
          </div>
        </header>

        {matchMode === "batch" ? (
          <MatchFinderBatchView
            anchorRole={anchorRole}
            onSwitchAnchorRole={setAnchorRole}
            anchorPerson={anchorRole === "bride" ? bride : groom}
            anchorCalc={anchorRole === "bride" ? brideCalc : groomCalc}
            candidates={candidateProfiles}
            onInspectCandidate={handleInspectCandidateFromBatch}
            onDetailedCandidate={handleDetailedCandidate}
            onAddCandidateClick={() => openEditModal(anchorRole === "bride" ? "groom" : "bride")}
            marriageRules={marriageRules}
            brideBhavaRules={brideBhavaRules}
            groomBhavaRules={groomBhavaRules}
            bothBhavaRules={bothBhavaRules}
            targetScope={targetScope}
            calculatePersonMatch={calculatePersonMatch}
          />
        ) : (
          <>
            {/* Bride & Groom Cards */}
            <section className="mf-persons-grid" aria-label="Horoscope Profiles">
              {/* Bride Card */}
              <div
                className="mf-person-card bride-card"
                onClick={() => openEditModal("bride")}
                role="button"
                tabIndex={0}
                aria-label="Edit Bride details"
              >
                <div className="mf-person-header">
                  <div className="mf-person-title-row">
                    <span className="mf-gender-icon" aria-hidden="true">👧</span>
                    <div>
                      <div className="mf-person-name-row">
                        <span className="mf-person-name">{bride.name || "Bride"}</span>
                        {anchorRole === "bride" ? (
                          <span className="mf-anchor-pill" title="Primary Anchor Person">⚓ Anchor</span>
                        ) : (
                          candidateProfiles.length > 0 && (
                            <span className="mf-candidate-pill" title="Matchmaking Candidates Pool">
                              {currentCandidateIdx >= 0
                                ? `Cand ${currentCandidateIdx + 1}/${candidateProfiles.length}`
                                : `${candidateProfiles.length} Candidates`}
                            </span>
                          )
                        )}
                      </div>
                      <div className="mf-person-age">Age: {brideAge}</div>
                    </div>
                  </div>

                  <div className="mf-person-header-actions">
                    {anchorRole === "groom" && candidateProfiles.length > 0 && (
                      <div className="mf-cand-stepper" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="mf-cand-step-btn"
                          disabled={currentCandidateIdx <= 0 && currentCandidateIdx !== -1}
                          onClick={() => handleNavigateCandidate(-1)}
                          title="Previous matchmaking candidate"
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <button
                          type="button"
                          className="mf-cand-step-btn"
                          disabled={currentCandidateIdx >= candidateProfiles.length - 1}
                          onClick={() => handleNavigateCandidate(1)}
                          title="Next matchmaking candidate"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      className="mf-chart-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setChartDivision("D1");
                        setChartModalTarget("bride");
                      }}
                      title="View Bride Chart (D1 / D9)"
                    >
                      <SouthIndianChartIcon />
                      <span>CHART</span>
                    </button>
                  </div>
                </div>

                <div className="mf-person-details">
                  <div className="mf-person-row">
                    <span className="mf-row-icon">📅</span>
                    <span>
                      {displayBirthDate(bride.date)} ({bride.time ? bride.time.slice(0, 5) : "--:--"})
                    </span>
                  </div>
                  <div className="mf-person-row">
                    <span className="mf-row-icon">📍</span>
                    <span>{bride.placeName || "Location"}</span>
                  </div>
                  <div className="mf-person-row">
                    <span className="mf-row-icon">✨</span>
                    <span>
                      {brideCalc.nakshatraPada || "Nakshatra"} · {brideCalc.rashiName || "Rashi"}
                      {brideCalc.ascendantRasiIndex !== undefined && (
                        <span> (Lagna: {formatRashiName(brideCalc.ascendantRasiIndex)})</span>
                      )}
                    </span>
                  </div>
                  {bride.gotram && (
                    <div className="mf-person-row">
                      <span className="mf-row-icon">🕉️</span>
                      <span>Gotram: {bride.gotram}</span>
                    </div>
                  )}
                </div>
                <div className="mf-person-click-hint">Click card to change birth details</div>
              </div>

              {/* Groom Card */}
              <div
                className="mf-person-card groom-card"
                onClick={() => openEditModal("groom")}
                role="button"
                tabIndex={0}
                aria-label="Edit Groom details"
              >
                <div className="mf-person-header">
                  <div className="mf-person-title-row">
                    <span className="mf-gender-icon" aria-hidden="true">👦</span>
                    <div>
                      <div className="mf-person-name-row">
                        <span className="mf-person-name">{groom.name || "Groom"}</span>
                        {anchorRole === "groom" ? (
                          <span className="mf-anchor-pill" title="Primary Anchor Person">⚓ Anchor</span>
                        ) : (
                          candidateProfiles.length > 0 && (
                            <span className="mf-candidate-pill" title="Matchmaking Candidates Pool">
                              {currentCandidateIdx >= 0
                                ? `Cand ${currentCandidateIdx + 1}/${candidateProfiles.length}`
                                : `${candidateProfiles.length} Candidates`}
                            </span>
                          )
                        )}
                      </div>
                      <div className="mf-person-age">Age: {groomAge}</div>
                    </div>
                  </div>

                  <div className="mf-person-header-actions">
                    {anchorRole === "bride" && candidateProfiles.length > 0 && (
                      <div className="mf-cand-stepper" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="mf-cand-step-btn"
                          disabled={currentCandidateIdx <= 0 && currentCandidateIdx !== -1}
                          onClick={() => handleNavigateCandidate(-1)}
                          title="Previous matchmaking candidate"
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <button
                          type="button"
                          className="mf-cand-step-btn"
                          disabled={currentCandidateIdx >= candidateProfiles.length - 1}
                          onClick={() => handleNavigateCandidate(1)}
                          title="Next matchmaking candidate"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      className="mf-chart-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setChartDivision("D1");
                        setChartModalTarget("groom");
                      }}
                      title="View Groom Chart (D1 / D9)"
                    >
                      <SouthIndianChartIcon />
                      <span>CHART</span>
                    </button>
                  </div>
                </div>

                <div className="mf-person-details">
                  <div className="mf-person-row">
                    <span className="mf-row-icon">📅</span>
                    <span>
                      {displayBirthDate(groom.date)} ({groom.time ? groom.time.slice(0, 5) : "--:--"})
                    </span>
                  </div>
                  <div className="mf-person-row">
                    <span className="mf-row-icon">📍</span>
                    <span>{groom.placeName || "Location"}</span>
                  </div>
                  <div className="mf-person-row">
                    <span className="mf-row-icon">✨</span>
                    <span>
                      {groomCalc.nakshatraPada || "Nakshatra"} · {groomCalc.rashiName || "Rashi"}
                      {groomCalc.ascendantRasiIndex !== undefined && (
                        <span> (Lagna: {formatRashiName(groomCalc.ascendantRasiIndex)})</span>
                      )}
                    </span>
                  </div>
                  {groom.gotram && (
                    <div className="mf-person-row">
                      <span className="mf-row-icon">🕉️</span>
                      <span>Gotram: {groom.gotram}</span>
                    </div>
                  )}
                </div>
                <div className="mf-person-click-hint">Click card to change birth details</div>
              </div>
            </section>

            {/* Compatibility Overview Dashboard */}
            {evaluation && (
              <section className="mf-scorecard-card" aria-label="Compatibility Scorecard">
                <div className="mf-score-overview-grid">
                  <div
                    className={`mf-percentage-pill ${evaluation.percentage >= 80
                      ? "pct-high"
                      : evaluation.percentage >= 50
                        ? "pct-medium"
                        : "pct-low"
                      }`}
                  >
                    <span>{evaluation.percentage}%</span>
                    <span className="mf-pct-label">Score</span>
                  </div>

                  <div className="mf-score-info-col">
                    <h2>{evaluation.verdict}</h2>
                    <div
                      className={`mf-score-verdict ${evaluation.failed === 0
                        ? ""
                        : evaluation.failed <= 2
                          ? "verdict-warn"
                          : "verdict-fail"
                        }`}
                    >
                      {evaluation.passed} of {evaluation.total} Conditions Fully Satisfied
                    </div>
                    <p className="mf-score-subtext">
                      Ashtakuta Milan: <strong>{evaluation.ashtakutaScore}</strong> /{" "}
                      {evaluation.ashtakutaMax} Gunas (Min Req: {marriageRules.minAshtakutaScore}) ·
                      Profile:{" "}
                      <strong>
                        {profiles.find((p) => p.id === activeProfileId)?.name || "Standard"}
                      </strong>
                    </p>
                    {gotraMatch && (
                      <p className="mf-score-subtext" style={{ marginTop: "0.25rem" }}>
                        Gotra &amp; Pravara:{" "}
                        <strong>
                          {gotraMatch.status === "different"
                            ? "✅ "
                            : gotraMatch.status === "same_pravara"
                              ? "⚠️ "
                              : "❌ "}
                          {gotraMatch.detail}
                        </strong>
                      </p>
                    )}
                    {(paapaSamyam || dashaSandhi) && (
                      <p className="mf-score-subtext" style={{ marginTop: "0.25rem" }}>
                        {paapaSamyam && (
                          <>
                            Paapa Samyam:{" "}
                            <strong>
                              {paapaSamyam.compatible ? "✅ " : "⚠️ "}
                              {paapaSamyam.summary}
                            </strong>
                          </>
                        )}
                        {paapaSamyam && dashaSandhi ? " · " : ""}
                        {dashaSandhi && (
                          <>
                            Dasha Sandhi:{" "}
                            <strong>
                              {dashaSandhi.hasSandhi ? "⚠️ " : "✅ "}
                              {dashaSandhi.hasSandhi
                                ? dashaSandhi.detail
                                : dashaSandhi.label}
                            </strong>
                          </>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="mf-stat-badge-group">
                    <div className="mf-stat-pill">
                      <span className="mf-stat-num pass-color">{evaluation.passed}</span>
                      <span className="mf-stat-label">Passed</span>
                    </div>
                    {evaluation.warnings > 0 && (
                      <div className="mf-stat-pill">
                        <span className="mf-stat-num warn-color">{evaluation.warnings}</span>
                        <span className="mf-stat-label">Caution</span>
                      </div>
                    )}
                    <div className="mf-stat-pill">
                      <span className="mf-stat-num fail-color">{evaluation.failed}</span>
                      <span className="mf-stat-label">Concerns</span>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Filter Bar */}
            <div className="mf-filter-bar">
              <div className="mf-filter-tabs">
                <button
                  type="button"
                  className={`mf-filter-tab-btn ${resultFilter === "all" ? "active" : ""}`}
                  onClick={() => setResultFilter("all")}
                >
                  All Conditions ({(evaluation?.total ?? 0) + (evaluation?.ignored ?? 0)})
                </button>
                <button
                  type="button"
                  className={`mf-filter-tab-btn ${resultFilter === "pass" ? "active" : ""}`}
                  onClick={() => setResultFilter("pass")}
                >
                  Passed ({evaluation?.passed ?? 0})
                </button>
                <button
                  type="button"
                  className={`mf-filter-tab-btn ${resultFilter === "fail" ? "active" : ""}`}
                  onClick={() => setResultFilter("fail")}
                >
                  Concerns &amp; Cautions (
                  {(evaluation?.failed ?? 0) + (evaluation?.warnings ?? 0)})
                </button>
                {(evaluation?.ignored ?? 0) > 0 && (
                  <button
                    type="button"
                    className={`mf-filter-tab-btn ${resultFilter === "ignored" ? "active" : ""}`}
                    onClick={() => setResultFilter("ignored")}
                  >
                    Ignored ({evaluation?.ignored ?? 0})
                  </button>
                )}
                <button
                  type="button"
                  className={`mf-filter-tab-btn is-tone-favourable ${resultFilter === "favourable" ? "active" : ""}`}
                  onClick={() => setResultFilter("favourable")}
                >
                  Favourable ({polarityCounts.favourable})
                </button>
                <button
                  type="button"
                  className={`mf-filter-tab-btn is-tone-challenging ${resultFilter === "challenging" ? "active" : ""}`}
                  onClick={() => setResultFilter("challenging")}
                >
                  Challenging ({polarityCounts.challenging})
                </button>
                <button
                  type="button"
                  className={`mf-filter-tab-btn is-tone-neutral ${resultFilter === "neutral" ? "active" : ""}`}
                  onClick={() => setResultFilter("neutral")}
                >
                  Neutral ({polarityCounts.neutral})
                </button>
              </div>
            </div>

            {/* Categorywise Results Display */}
            <section className="mf-categories-container" aria-label="Conditions by Category">
              {displayedCategories.map((cat) => (
                <details key={cat.key} className="mf-category-card" open>
                  <summary className="mf-category-summary">
                    <div className="mf-category-title-wrap">
                      <span className="mf-category-icon" aria-hidden="true">{cat.icon}</span>
                      <span className="mf-category-name">{cat.label}</span>
                    </div>
                    <div className="mf-category-badges">
                      {(() => {
                        const catTone = { favourable: 0, challenging: 0, neutral: 0 };
                        for (const item of cat.items) {
                          const key = resolveMatchToneKey(item.status, item.polarity);
                          if (key) catTone[key] += 1;
                        }
                        if (!catTone.favourable && !catTone.challenging && !catTone.neutral) return null;
                        return (
                          <div className="mf-cat-polarity-pills">
                            {catTone.favourable > 0 && (
                              <span className="mf-cat-mini-pill tone-favourable" title="Favourable">
                                ● {catTone.favourable}
                              </span>
                            )}
                            {catTone.challenging > 0 && (
                              <span className="mf-cat-mini-pill tone-challenging" title="Challenging">
                                ● {catTone.challenging}
                              </span>
                            )}
                            {catTone.neutral > 0 && (
                              <span className="mf-cat-mini-pill tone-neutral" title="Neutral">
                                ● {catTone.neutral}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                      <span
                        className={`mf-cat-count-badge ${cat.failed > 0 ? "has-concerns" : ""}`}
                      >
                        {cat.passed} / {cat.total - (cat.ignored || 0)} Passed
                        {cat.failed > 0 && ` · ${cat.failed} Concern${cat.failed > 1 ? "s" : ""}`}
                        {cat.ignored > 0 && ` · ${cat.ignored} Ignored`}
                      </span>
                    </div>
                  </summary>
                  {(() => {
                    const stripPersonPrefix = (title: string) =>
                      title.replace(/^(Bride|Groom)\s*:?\s+/i, "").trim();

                    const resolveMatchTone = (
                      status: (typeof cat.items)[number]["status"],
                      polarity?: ResultCardPolarity,
                    ): { toneClass: string; tooltip?: string } => {
                      if (!polarity || status === "ignored" || status === "warning") {
                        return { toneClass: "" };
                      }
                      if (polarity === "favourable") {
                        return status === "pass"
                          ? { toneClass: "tone-favourable", tooltip: "Favourable (Shubham)" }
                          : { toneClass: "tone-neutral", tooltip: "Favourable Yoga Absent" };
                      }
                      if (polarity === "challenging") {
                        return status === "pass"
                          ? { toneClass: "tone-challenging", tooltip: "Challenging (Ashubham)" }
                          : { toneClass: "tone-favourable", tooltip: "No Affliction (Shubham)" };
                      }
                      return { toneClass: "tone-neutral", tooltip: "Neutral (Contextual)" };
                    };

                    const renderStatusIcon = (status: (typeof cat.items)[number]["status"]) => (
                      <div className="mf-status-icon-wrap" aria-hidden="true">
                        {status === "pass" ? "✓" : status === "warning" ? "!" : status === "ignored" ? "⚪" : "✕"}
                      </div>
                    );

                    const renderResultCard = (item: (typeof cat.items)[number]) => {
                      const tone = resolveMatchTone(item.status, item.polarity);
                      return (
                        <div
                          key={item.id}
                          className={`mf-result-card status-${item.status}${tone.toneClass ? ` ${tone.toneClass}` : ""}`}
                          title={tone.tooltip}
                        >
                          {renderStatusIcon(item.status)}
                          <div className="mf-result-body">
                            <div className="mf-result-meta-row">
                              <span className={`mf-target-tag target-${item.target.toLowerCase()}`}>{item.target}</span>
                              {item.status === "ignored" && (
                                <span className="mf-status-badge is-ignored">Ignored</span>
                              )}
                              {tone.tooltip && (
                                <span className={`mf-polarity-chip ${tone.toneClass}`}>{tone.tooltip}</span>
                              )}
                            </div>
                            <h4 className="mf-result-title">{item.title}</h4>
                            <p className="mf-result-detail">{item.detail}</p>
                          </div>
                        </div>
                      );
                    };

                    const renderSideCell = (
                      item: (typeof cat.items)[number] | undefined,
                      side: "bride" | "groom",
                      showTitle: boolean,
                    ) => {
                      if (!item) {
                        return (
                          <div className={`mf-bg-cell mf-bg-cell-${side} mf-bg-cell-empty`}>
                            <span>—</span>
                          </div>
                        );
                      }
                      const tone = resolveMatchTone(item.status, item.polarity);
                      return (
                        <div
                          className={`mf-result-card mf-bg-cell mf-bg-cell-${side} status-${item.status}${tone.toneClass ? ` ${tone.toneClass}` : ""}`}
                          title={tone.tooltip}
                        >
                          {renderStatusIcon(item.status)}
                          <div className="mf-result-body">
                            {showTitle && (
                              <h4 className="mf-result-title">
                                {stripPersonPrefix(item.title)}
                              </h4>
                            )}
                            {item.status === "ignored" && (
                              <span className="mf-status-badge is-ignored">Ignored</span>
                            )}
                            {tone.tooltip && (
                              <span className={`mf-polarity-chip ${tone.toneClass}`}>{tone.tooltip}</span>
                            )}
                            <p className="mf-result-detail">{item.detail}</p>
                          </div>
                        </div>
                      );
                    };

                    const brideItems = cat.items.filter((item) => item.target === "Bride");
                    const groomItems = cat.items.filter((item) => item.target === "Groom");
                    const bothItems = cat.items.filter(
                      (item) => item.target !== "Bride" && item.target !== "Groom",
                    );
                    const hasSplitColumns = brideItems.length > 0 || groomItems.length > 0;

                    if (!hasSplitColumns) {
                      if (cat.key === "ashtakuta" && cat.items.length > 1) {
                        const scoreItem = cat.items.find((i) => i.id === "ashtakuta-score");
                        const kutaItems = cat.items.filter((i) => i.id !== "ashtakuta-score");
                        return (
                          <div className="mf-category-items-grid">
                            {scoreItem && renderResultCard(scoreItem)}
                            <div className="mf-ashtakuta-grid">
                              {kutaItems.map(renderResultCard)}
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div className="mf-category-items-grid">
                          {cat.items.map(renderResultCard)}
                        </div>
                      );
                    }

                    // Group matching Bride & Groom conditions so common titles render once
                    const pairMap = new Map<
                      string,
                      { title: string; bride?: (typeof cat.items)[number]; groom?: (typeof cat.items)[number] }
                    >();
                    const rowOrder: string[] = [];

                    for (const item of brideItems) {
                      const baseTitle = stripPersonPrefix(item.title);
                      const key = baseTitle.toLowerCase();
                      if (!pairMap.has(key)) {
                        pairMap.set(key, { title: baseTitle });
                        rowOrder.push(key);
                      }
                      const entry = pairMap.get(key)!;
                      if (!entry.bride) {
                        entry.bride = item;
                      } else {
                        const dupKey = `${key}::b::${item.id}`;
                        pairMap.set(dupKey, { title: baseTitle, bride: item });
                        rowOrder.push(dupKey);
                      }
                    }

                    for (const item of groomItems) {
                      const baseTitle = stripPersonPrefix(item.title);
                      const key = baseTitle.toLowerCase();
                      if (!pairMap.has(key)) {
                        pairMap.set(key, { title: baseTitle });
                        rowOrder.push(key);
                      }
                      const entry = pairMap.get(key)!;
                      if (!entry.groom) {
                        entry.groom = item;
                      } else {
                        const dupKey = `${key}::g::${item.id}`;
                        pairMap.set(dupKey, { title: baseTitle, groom: item });
                        rowOrder.push(dupKey);
                      }
                    }

                    const rows = rowOrder.map((k) => ({ key: k, ...pairMap.get(k)! }));

                    return (
                      <div className="mf-category-items-grid mf-has-split">
                        <div className="mf-bg-col-headers">
                          <div className="mf-bg-col-header mf-bg-col-header-bride">
                            <span>👧 Bride</span>
                            <span className="mf-bg-col-count">
                              {brideItems.filter((i) => i.status === "pass").length} / {brideItems.filter((i) => i.status !== "ignored").length}
                            </span>
                          </div>
                          <div className="mf-bg-col-header mf-bg-col-header-groom">
                            <span>👦 Groom</span>
                            <span className="mf-bg-col-count">
                              {groomItems.filter((i) => i.status === "pass").length} / {groomItems.filter((i) => i.status !== "ignored").length}
                            </span>
                          </div>
                        </div>

                        <div className="mf-bg-rows">
                          {rows.map((row) => {
                            const isPaired = Boolean(row.bride && row.groom);
                            return (
                              <div key={row.key} className={`mf-bg-row ${isPaired ? "is-paired" : "is-single"}`}>
                                {isPaired && (
                                  <h4 className="mf-bg-shared-title">{row.title}</h4>
                                )}
                                <div className="mf-bg-row-grid">
                                  {renderSideCell(row.bride, "bride", !isPaired)}
                                  {renderSideCell(row.groom, "groom", !isPaired)}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {bothItems.length > 0 && (
                          <div className="mf-category-both-list">
                            {bothItems.map(renderResultCard)}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </details>
              ))}

              {displayedCategories.length === 0 && (
                <div style={{ padding: "2rem", textAlign: "center", color: "var(--jk-text-secondary)" }}>
                  No conditions match the selected filter.
                </div>
              )}
            </section>
          </>
        )}

        {/* ==================================================================
            Professional Conditions Settings Dialog (Muhurtha Finder Layout)
           ================================================================== */}
        {isSettingsOpen && (
          <dialog
            ref={settingsDialogRef}
            className="finder-condition-dialog mf-settings-modal"
            aria-labelledby="mf-dialog-conditions-title"
            onClick={(e) => {
              if (e.target === settingsDialogRef.current) {
                cancelSettingsDialog();
              }
            }}
            onCancel={(e) => {
              e.preventDefault();
              cancelSettingsDialog();
            }}
          >
            <div className="finder-condition-content">
              <header className="mf-dialog-header">
                <div className="mf-dialog-header-text">
                  <h2 id="mf-dialog-conditions-title">⚙️ Match &amp; Chart Conditions</h2>
                  <div className="mf-dialog-header-badges">
                    <span className="mf-dialog-badge">
                      Profile: <strong>{profiles.find((p) => p.id === activeProfileId)?.name || "Standard"}</strong>
                    </span>
                    <span className="mf-dialog-badge">
                      Scope: <strong>{targetScope.toUpperCase()}</strong>
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="mf-dialog-close-btn"
                  onClick={cancelSettingsDialog}
                  aria-label="Close conditions settings"
                  title="Cancel and close"
                >
                  ✕
                </button>
              </header>
              <p className="mf-dialog-description">
                Configure classical compatibility criteria, individual Kutas, and
                specific planetary placement rules.
              </p>

              {/* Filter / Search Toolbar (Muhurtha Finder design) */}
              <div className="finder-filter-toolbar">
                <div className="finder-search-input-wrapper">
                  <Search size={16} className="finder-search-icon" aria-hidden="true" />
                  <input
                    type="search"
                    className="finder-condition-search-input"
                    placeholder="Search conditions, planets, bhavas, doshas..."
                    value={conditionSearchQuery}
                    onChange={(e) => setConditionSearchQuery(e.target.value)}
                    aria-label="Search conditions"
                  />
                  {conditionSearchQuery && (
                    <button
                      type="button"
                      className="finder-search-clear-btn"
                      onClick={() => setConditionSearchQuery("")}
                      title="Clear search"
                    >
                      ✕
                    </button>
                  )}
                </div>
                <div className="finder-quick-chips" role="group" aria-label="Quick filters">
                  <button
                    type="button"
                    className={`finder-chip ${!conditionSearchQuery && !conditionActiveOnly ? "active" : ""}`}
                    onClick={() => {
                      setConditionSearchQuery("");
                      setConditionActiveOnly(false);
                    }}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    className={`finder-chip ${conditionActiveOnly ? "active" : ""}`}
                    onClick={() => setConditionActiveOnly((prev) => !prev)}
                  >
                    Active
                  </button>
                  {["Kuta", "Kuja", "Lagna", "7th", "Placement", "Aspect", "Avastha"].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      className={`finder-chip ${conditionSearchQuery.toLowerCase() === chip.toLowerCase() ? "active" : ""
                        }`}
                      onClick={() => {
                        setConditionActiveOnly(false);
                        setConditionSearchQuery((current) =>
                          current.toLowerCase() === chip.toLowerCase() ? "" : chip,
                        );
                      }}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              {/* Target Tab Switcher inside Dialog */}
              <div className="mf-dialog-target-tabs" style={{ marginBottom: "0.65rem" }}>
                <button
                  type="button"
                  className={`mf-dialog-target-tab ${dialogTargetTab === "both" ? "is-active" : ""}`}
                  onClick={() => setDialogTargetTab("both")}
                >
                  👫 Both &amp; Ashtakuta Rules
                </button>
                <button
                  type="button"
                  className={`mf-dialog-target-tab ${dialogTargetTab === "bride" ? "is-active" : ""}`}
                  onClick={() => setDialogTargetTab("bride")}
                >
                  👧 Bride Specific Rules
                </button>
                <button
                  type="button"
                  className={`mf-dialog-target-tab ${dialogTargetTab === "groom" ? "is-active" : ""}`}
                  onClick={() => setDialogTargetTab("groom")}
                >
                  👦 Groom Specific Rules
                </button>
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "0.4rem",
                  marginBottom: "0.9rem",
                  padding: "0.5rem 0.65rem",
                  borderRadius: "0.45rem",
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                }}
              >
                <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#1e293b" }}>
                  3-Pillar Sutra ({dialogTargetTab === "both" ? "Both" : dialogTargetTab === "bride" ? "Bride" : "Groom"}):
                </span>
                {[
                  { label: "Lagna (H1 · Su)", house: 1, karaka: "Sun", idx: 1 },
                  { label: "Dhana (H2 · Gu)", house: 2, karaka: "Jupiter", idx: 5 },
                  { label: "Santana (H5 · Gu)", house: 5, karaka: "Jupiter", idx: 5 },
                  { label: "Kalatra (H7 · Sk)", house: 7, karaka: "Venus", idx: 6 },
                  { label: "Ayushya (H8 · Sa)", house: 8, karaka: "Saturn", idx: 7 },
                ].map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    className="finder-chip"
                    onClick={() => applyMatch3PillarSutra(tpl.label, tpl.house, tpl.karaka, tpl.idx)}
                  >
                    + {tpl.label}
                  </button>
                ))}
                {sutraAppliedMsg && (
                  <span style={{ fontSize: "0.76rem", color: "#15803d", fontWeight: 600, marginLeft: "auto" }}>
                    {sutraAppliedMsg}
                  </span>
                )}
              </div>

              {/* TAB: BOTH & ASHTAKUTA RULES */}
              {dialogTargetTab === "both" && (
                <>
                  {/* Minimum Guna Score Input Box */}
                  <div className="mf-guna-input-card">
                    <div className="mf-guna-input-label-wrap">
                      <span className="mf-guna-input-label">Minimum Required Ashtakuta Gunas</span>
                      <span className="mf-guna-input-desc">
                        Threshold of points out of 36 required for a favorable match.
                      </span>
                    </div>
                    <div className="mf-guna-input-controls">
                      <input
                        type="number"
                        className="mf-guna-number-input"
                        min={1}
                        max={36}
                        value={marriageRules.minAshtakutaScore}
                        onChange={(e) => {
                          const val = Math.max(1, Math.min(36, Number(e.target.value) || 18));
                          setMarriageRules((prev) => ({ ...prev, minAshtakutaScore: val }));
                        }}
                        aria-label="Minimum Guna score"
                      />
                      <span className="mf-guna-max-label">/ 36 Gunas</span>
                    </div>
                  </div>

                  {/* Ashtakuta Individual Kutas Toggle Grid */}
                  <div className="mf-kutas-toggle-section" style={{ marginTop: "1rem" }}>
                    <h3 style={{ fontSize: "0.95rem", marginBottom: "0.5rem" }}>
                      Ashtakuta &amp; Dvadashakuta Kutas (Enable / Ignore)
                    </h3>
                    <div className="mf-kutas-toggle-grid">
                      {KUTA_METADATA.map((k) => (
                        <label key={k.key} className="mf-kuta-toggle-card">
                          <span style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                            <input
                              type="checkbox"
                              checked={Boolean(marriageRules.enabledKutas[k.key])}
                              onChange={(e) => handleKutaToggle(k.key, e.target.checked)}
                            />
                            <span>{k.label}</span>
                          </span>
                          {k.maxPts > 0 && (
                            <span className="mf-kuta-pts-badge">({k.maxPts} pts)</span>
                          )}
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Core Marriage Conditions Checkboxes (Line by Line) */}
                  <div className="mf-special-conditions-section" style={{ marginTop: "1.25rem" }}>
                    <h3 style={{ fontSize: "0.95rem", marginBottom: "0.35rem", fontWeight: 700 }}>
                      Special Marriage Conditions &amp; Exceptions
                    </h3>
                    <p style={{ fontSize: "0.8rem", color: "var(--mf-muted)", marginBottom: "0.75rem" }}>
                      Enable or disable specific classical Vedic marriage compatibility filters.
                    </p>
                    <div className="mf-rules-grid">
                      <label className="mf-rule-checkbox-label">
                        <input
                          type="checkbox"
                          checked={marriageRules.allowAmshaNadiException}
                          onChange={(e) => {
                            setMarriageRules((prev) => ({
                              ...prev,
                              allowAmshaNadiException: e.target.checked,
                            }));
                          }}
                        />
                        <div className="mf-rule-text-wrap">
                          <span className="mf-rule-title">Allow Amsha Nadi Exception</span>
                          <span className="mf-rule-desc">Cancels Nadi Dosha if Bride and Groom have differing Navamsha Rashi signs</span>
                        </div>
                      </label>

                      <label className="mf-rule-checkbox-label">
                        <input
                          type="checkbox"
                          checked={marriageRules.allowBhakootaException}
                          onChange={(e) => {
                            setMarriageRules((prev) => ({
                              ...prev,
                              allowBhakootaException: e.target.checked,
                            }));
                          }}
                        />
                        <div className="mf-rule-text-wrap">
                          <span className="mf-rule-title">Allow Amsha Maitri Bhakoota Exception</span>
                          <span className="mf-rule-desc">Cancels Bhakoota Dosha if Navamsha Lords are natural or temporal friends</span>
                        </div>
                      </label>

                      {/* Dedicated Kuja (Manglik) Dosha Multi-Reference Engine */}
                      <div className="mf-kuja-engine-card">
                        <div className="mf-kuja-engine-header">
                          <label className="mf-kuja-master-label">
                            <input
                              type="checkbox"
                              checked={marriageRules.checkKujaDosha}
                              onChange={(e) => {
                                setMarriageRules((prev) => ({
                                  ...prev,
                                  checkKujaDosha: e.target.checked,
                                  kujaConfig: {
                                    ...(prev.kujaConfig || DEFAULT_KUJA_DOSHA_CONFIG),
                                    enabled: e.target.checked,
                                  },
                                }));
                              }}
                            />
                            <div className="mf-rule-text-wrap">
                              <span className="mf-rule-title">🛡️ Kuja (Manglik) Dosha Multi-Reference Engine</span>
                              <span className="mf-rule-desc">
                                Detect Mars affliction from Janma Lagna, Janma Rashi (Moon), and Shukra (Venus) with customizable house filters.
                              </span>
                            </div>
                          </label>
                        </div>

                        {marriageRules.checkKujaDosha && (
                          <div className="mf-kuja-subpanels">
                            {/* 1. From Janma Lagna */}
                            <div className="mf-kuja-ref-card">
                              <div className="mf-kuja-ref-header">
                                <label className="mf-kuja-ref-toggle">
                                  <input
                                    type="checkbox"
                                    checked={marriageRules.kujaConfig?.checkLagna ?? true}
                                    onChange={(e) => {
                                      setMarriageRules((prev) => ({
                                        ...prev,
                                        kujaConfig: {
                                          ...(prev.kujaConfig || DEFAULT_KUJA_DOSHA_CONFIG),
                                          checkLagna: e.target.checked,
                                        },
                                      }));
                                    }}
                                  />
                                  <strong>From Janma Lagna (Ascendant)</strong>
                                </label>
                                <span className="mf-kuja-count-badge">
                                  {(marriageRules.kujaConfig?.lagnaHouses ?? [1, 2, 4, 7, 8, 12]).length} / 6 Houses
                                </span>
                              </div>
                              <div className="mf-kuja-houses-row">
                                {KUJA_DOSHA_HOUSES.map((house) => {
                                  const isChecked = (marriageRules.kujaConfig?.lagnaHouses ?? [1, 2, 4, 7, 8, 12]).includes(house);
                                  const isDisabled = !(marriageRules.kujaConfig?.checkLagna ?? true);
                                  return (
                                    <label
                                      key={house}
                                      className={`mf-kuja-house-pill ${isChecked ? "active" : ""} ${isDisabled ? "disabled" : ""}`}
                                    >
                                      <input
                                        type="checkbox"
                                        disabled={isDisabled}
                                        checked={isChecked}
                                        onChange={(e) => {
                                          const cur = marriageRules.kujaConfig?.lagnaHouses ?? [1, 2, 4, 7, 8, 12];
                                          const next = e.target.checked
                                            ? [...cur, house].sort((a, b) => a - b)
                                            : cur.filter((h) => h !== house);
                                          setMarriageRules((prev) => ({
                                            ...prev,
                                            kujaConfig: {
                                              ...(prev.kujaConfig || DEFAULT_KUJA_DOSHA_CONFIG),
                                              lagnaHouses: next,
                                            },
                                          }));
                                        }}
                                      />
                                      <span>{house === 1 ? "1st" : house === 2 ? "2nd" : `${house}th`}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>

                            {/* 2. From Janma Rashi (Moon / Chandra) */}
                            <div className="mf-kuja-ref-card">
                              <div className="mf-kuja-ref-header">
                                <label className="mf-kuja-ref-toggle">
                                  <input
                                    type="checkbox"
                                    checked={marriageRules.kujaConfig?.checkMoon ?? true}
                                    onChange={(e) => {
                                      setMarriageRules((prev) => ({
                                        ...prev,
                                        kujaConfig: {
                                          ...(prev.kujaConfig || DEFAULT_KUJA_DOSHA_CONFIG),
                                          checkMoon: e.target.checked,
                                        },
                                      }));
                                    }}
                                  />
                                  <strong>From Janma Rashi (Moon / Chandra)</strong>
                                </label>
                                <span className="mf-kuja-count-badge">
                                  {(marriageRules.kujaConfig?.moonHouses ?? [1, 2, 4, 7, 8, 12]).length} / 6 Houses
                                </span>
                              </div>
                              <div className="mf-kuja-houses-row">
                                {KUJA_DOSHA_HOUSES.map((house) => {
                                  const isChecked = (marriageRules.kujaConfig?.moonHouses ?? [1, 2, 4, 7, 8, 12]).includes(house);
                                  const isDisabled = !(marriageRules.kujaConfig?.checkMoon ?? true);
                                  return (
                                    <label
                                      key={house}
                                      className={`mf-kuja-house-pill ${isChecked ? "active" : ""} ${isDisabled ? "disabled" : ""}`}
                                    >
                                      <input
                                        type="checkbox"
                                        disabled={isDisabled}
                                        checked={isChecked}
                                        onChange={(e) => {
                                          const cur = marriageRules.kujaConfig?.moonHouses ?? [1, 2, 4, 7, 8, 12];
                                          const next = e.target.checked
                                            ? [...cur, house].sort((a, b) => a - b)
                                            : cur.filter((h) => h !== house);
                                          setMarriageRules((prev) => ({
                                            ...prev,
                                            kujaConfig: {
                                              ...(prev.kujaConfig || DEFAULT_KUJA_DOSHA_CONFIG),
                                              moonHouses: next,
                                            },
                                          }));
                                        }}
                                      />
                                      <span>{house === 1 ? "1st" : house === 2 ? "2nd" : `${house}th`}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>

                            {/* 3. From Shukra (Venus / Kalatrakaraka) */}
                            <div className="mf-kuja-ref-card">
                              <div className="mf-kuja-ref-header">
                                <label className="mf-kuja-ref-toggle">
                                  <input
                                    type="checkbox"
                                    checked={marriageRules.kujaConfig?.checkVenus ?? true}
                                    onChange={(e) => {
                                      setMarriageRules((prev) => ({
                                        ...prev,
                                        kujaConfig: {
                                          ...(prev.kujaConfig || DEFAULT_KUJA_DOSHA_CONFIG),
                                          checkVenus: e.target.checked,
                                        },
                                      }));
                                    }}
                                  />
                                  <strong>From Shukra (Venus / Kalatrakaraka)</strong>
                                </label>
                                <span className="mf-kuja-count-badge">
                                  {(marriageRules.kujaConfig?.venusHouses ?? [1, 2, 4, 7, 8, 12]).length} / 6 Houses
                                </span>
                              </div>
                              <div className="mf-kuja-houses-row">
                                {KUJA_DOSHA_HOUSES.map((house) => {
                                  const isChecked = (marriageRules.kujaConfig?.venusHouses ?? [1, 2, 4, 7, 8, 12]).includes(house);
                                  const isDisabled = !(marriageRules.kujaConfig?.checkVenus ?? true);
                                  return (
                                    <label
                                      key={house}
                                      className={`mf-kuja-house-pill ${isChecked ? "active" : ""} ${isDisabled ? "disabled" : ""}`}
                                    >
                                      <input
                                        type="checkbox"
                                        disabled={isDisabled}
                                        checked={isChecked}
                                        onChange={(e) => {
                                          const cur = marriageRules.kujaConfig?.venusHouses ?? [1, 2, 4, 7, 8, 12];
                                          const next = e.target.checked
                                            ? [...cur, house].sort((a, b) => a - b)
                                            : cur.filter((h) => h !== house);
                                          setMarriageRules((prev) => ({
                                            ...prev,
                                            kujaConfig: {
                                              ...(prev.kujaConfig || DEFAULT_KUJA_DOSHA_CONFIG),
                                              venusHouses: next,
                                            },
                                          }));
                                        }}
                                      />
                                      <span>{house === 1 ? "1st" : house === 2 ? "2nd" : `${house}th`}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Kuja Options: Cancellations & Samyam */}
                            <div className="mf-kuja-options-row">
                              <label className="mf-rule-checkbox-label">
                                <input
                                  type="checkbox"
                                  checked={marriageRules.kujaConfig?.allowExceptions ?? true}
                                  onChange={(e) => {
                                    setMarriageRules((prev) => ({
                                      ...prev,
                                      kujaConfig: {
                                        ...(prev.kujaConfig || DEFAULT_KUJA_DOSHA_CONFIG),
                                        allowExceptions: e.target.checked,
                                      },
                                    }));
                                  }}
                                />
                                <div className="mf-rule-text-wrap">
                                  <span className="mf-rule-title">Allow Classical Exceptions &amp; Cancellations</span>
                                  <span className="mf-rule-desc">
                                    Cancels Dosha if Mars is in own/exalted sign (Aries, Scorpio, Capricorn), friendly signs (Leo, Aquarius),
                                    or in Chandra/Guru Mangala yoga.
                                  </span>
                                </div>
                              </label>

                              <label className="mf-rule-checkbox-label">
                                <input
                                  type="checkbox"
                                  checked={marriageRules.requireKujaDoshaBalance}
                                  onChange={(e) => {
                                    setMarriageRules((prev) => ({
                                      ...prev,
                                      requireKujaDoshaBalance: e.target.checked,
                                    }));
                                  }}
                                />
                                <div className="mf-rule-text-wrap">
                                  <span className="mf-rule-title">Require Kuja Dosha Samyam (Mutual Balance)</span>
                                  <span className="mf-rule-desc">
                                    Enforce that either both charts have active Kuja Dosha, or neither chart has it.
                                  </span>
                                </div>
                              </label>
                            </div>
                          </div>
                        )}
                      </div>

                      <label className="mf-rule-checkbox-label">
                        <input
                          type="checkbox"
                          checked={marriageRules.checkLagnaRelation}
                          onChange={(e) => {
                            setMarriageRules((prev) => ({
                              ...prev,
                              checkLagnaRelation: e.target.checked,
                            }));
                          }}
                        />
                        <div className="mf-rule-text-wrap">
                          <span className="mf-rule-title">Check Lagna to Lagna Angular Relation</span>
                          <span className="mf-rule-desc">Check mutual Lagna axis: 1/7, 3/11, 4/10, 5/9 are harmonious, avoiding 6/8 and 2/12</span>
                        </div>
                      </label>

                      <label className="mf-rule-checkbox-label">
                        <input
                          type="checkbox"
                          checked={marriageRules.checkLagnaLordMaitri}
                          onChange={(e) => {
                            setMarriageRules((prev) => ({
                              ...prev,
                              checkLagnaLordMaitri: e.target.checked,
                            }));
                          }}
                        />
                        <div className="mf-rule-text-wrap">
                          <span className="mf-rule-title">Check Lagna Lords Mutual Friendship</span>
                          <span className="mf-rule-desc">Require mutual planetary friendship (Mitra or Sama) between Ascendant Lords</span>
                        </div>
                      </label>

                      <label className="mf-rule-checkbox-label">
                        <input
                          type="checkbox"
                          checked={marriageRules.checkSeventhLordDignity}
                          onChange={(e) => {
                            setMarriageRules((prev) => ({
                              ...prev,
                              checkSeventhLordDignity: e.target.checked,
                            }));
                          }}
                        />
                        <div className="mf-rule-text-wrap">
                          <span className="mf-rule-title">Check 7th Lord Dignity &amp; Dusthana Placement</span>
                          <span className="mf-rule-desc">Ensure 7th Lords are not debilitated, combust, or placed in 6th, 8th, or 12th houses</span>
                        </div>
                      </label>
                    </div>
                  </div>

                  {/* Common Both Bhava Rules */}
                  <div style={{ marginTop: "1rem" }}>
                    <h3 style={{ fontSize: "0.95rem", marginBottom: "0.25rem" }}>
                      Mutual Planetary &amp; Bhava Rules (Applied to Both)
                    </h3>
                    <p
                      style={{
                        fontSize: "0.8rem",
                        color: "var(--jk-text-secondary)",
                        marginBottom: "0.75rem",
                      }}
                    >
                      Configure rules applied equally to Bride and Groom (excluding Bhava Shuddhi).
                    </p>
                    <FinderBhavaSettings
                      selections={bothBhavaRules}
                      onChange={(key, selection) => {
                        setBothBhavaRules((prev) => ({ ...prev, [key]: selection }));
                      }}
                      searchQuery={conditionSearchQuery}
                      activeOnly={conditionActiveOnly}
                      excludedCategories={["shuddhi"]}
                    />
                  </div>

                  {/* Custom Conditions (Muhurtha Finder Engine) */}
                  <div style={{ marginTop: "1.25rem" }}>
                    <FinderCustomRuleSettings
                      rules={customRules}
                      event={"marriage" as any}
                      date={bride.date || "1998-07-20"}
                      placeLabel={cityByKey(draftCityKey).name}
                      getRulePolarity={(ruleId) => rulePolarity[ruleId] ?? ""}
                      onChangeRulePolarity={(ruleId, polarity) => {
                        setRulePolarity((prev) => {
                          const next = { ...prev };
                          if (polarity) next[ruleId] = polarity;
                          else delete next[ruleId];
                          return next;
                        });
                      }}
                      onSave={(updated) => {
                        writeCustomRules(updated);
                        setCustomRules(updated);
                      }}
                      onPreview={async (rule, d, t) => {
                        const bCity = cityByKey(bride.cityKey);
                        return previewFinderCustomRule(
                          rule,
                          d,
                          t,
                          bCity,
                          {
                            nakshatra: NAKSHATRA_NAMES[brideCalc.nakshatraIndex ?? 0] || "Ashwini",
                            pada: (brideCalc.pada ?? 1) as number | "",
                          },
                          {
                            nakshatra: NAKSHATRA_NAMES[groomCalc.nakshatraIndex ?? 0] || "Ashwini",
                            pada: (groomCalc.pada ?? 1) as number | "",
                          },
                        );
                      }}
                    />
                  </div>
                </>
              )}

              {/* TAB: BRIDE SPECIFIC RULES */}
              {dialogTargetTab === "bride" && (
                <div>
                  <h3 style={{ fontSize: "0.95rem", marginBottom: "0.25rem" }}>
                    👧 Bride&apos;s Specific Chart Conditions
                  </h3>
                  <p
                    style={{
                      fontSize: "0.8rem",
                      color: "var(--jk-text-secondary)",
                      marginBottom: "0.75rem",
                    }}
                  >
                    These placement, aspect, and dignity rules are evaluated strictly against the
                    Bride&apos;s horoscope.
                  </p>
                  <FinderBhavaSettings
                    selections={brideBhavaRules}
                    onChange={(key, selection) => {
                      setBrideBhavaRules((prev) => ({ ...prev, [key]: selection }));
                    }}
                    searchQuery={conditionSearchQuery}
                    activeOnly={conditionActiveOnly}
                    excludedCategories={["shuddhi"]}
                  />
                  <div style={{ marginTop: "1.25rem" }}>
                    <FinderCustomRuleSettings
                      rules={customRules}
                      event={"custom-match-bride" as any}
                      titlePrefix="Bride "
                      date={bride.date || "1998-07-20"}
                      placeLabel={cityByKey(bride.cityKey).name}
                      getRulePolarity={(ruleId) => rulePolarity[ruleId] ?? ""}
                      onChangeRulePolarity={(ruleId, polarity) => {
                        setRulePolarity((prev) => {
                          const next = { ...prev };
                          if (polarity) next[ruleId] = polarity;
                          else delete next[ruleId];
                          return next;
                        });
                      }}
                      onSave={(updated) => {
                        writeCustomRules(updated);
                        setCustomRules(updated);
                      }}
                      onPreview={async (rule, d, t) => {
                        const bCity = cityByKey(bride.cityKey);
                        return previewFinderCustomRule(
                          rule,
                          d,
                          t,
                          bCity,
                          {
                            nakshatra: NAKSHATRA_NAMES[brideCalc.nakshatraIndex ?? 0] || "Ashwini",
                            pada: (brideCalc.pada ?? 1) as number | "",
                          },
                          {
                            nakshatra: NAKSHATRA_NAMES[groomCalc.nakshatraIndex ?? 0] || "Ashwini",
                            pada: (groomCalc.pada ?? 1) as number | "",
                          },
                        );
                      }}
                    />
                  </div>
                </div>
              )}

              {/* TAB: GROOM SPECIFIC RULES */}
              {dialogTargetTab === "groom" && (
                <div>
                  <h3 style={{ fontSize: "0.95rem", marginBottom: "0.25rem" }}>
                    👦 Groom&apos;s Specific Chart Conditions
                  </h3>
                  <p
                    style={{
                      fontSize: "0.8rem",
                      color: "var(--jk-text-secondary)",
                      marginBottom: "0.75rem",
                    }}
                  >
                    These placement, aspect, and dignity rules are evaluated strictly against the
                    Groom&apos;s horoscope.
                  </p>
                  <FinderBhavaSettings
                    selections={groomBhavaRules}
                    onChange={(key, selection) => {
                      setGroomBhavaRules((prev) => ({ ...prev, [key]: selection }));
                    }}
                    searchQuery={conditionSearchQuery}
                    activeOnly={conditionActiveOnly}
                    excludedCategories={["shuddhi"]}
                  />
                  <div style={{ marginTop: "1.25rem" }}>
                    <FinderCustomRuleSettings
                      rules={customRules}
                      event={"custom-match-groom" as any}
                      titlePrefix="Groom "
                      date={groom.date || "1995-03-15"}
                      placeLabel={cityByKey(groom.cityKey).name}
                      getRulePolarity={(ruleId) => rulePolarity[ruleId] ?? ""}
                      onChangeRulePolarity={(ruleId, polarity) => {
                        setRulePolarity((prev) => {
                          const next = { ...prev };
                          if (polarity) next[ruleId] = polarity;
                          else delete next[ruleId];
                          return next;
                        });
                      }}
                      onSave={(updated) => {
                        writeCustomRules(updated);
                        setCustomRules(updated);
                      }}
                      onPreview={async (rule, d, t) => {
                        const gCity = cityByKey(groom.cityKey);
                        return previewFinderCustomRule(
                          rule,
                          d,
                          t,
                          gCity,
                          {
                            nakshatra: NAKSHATRA_NAMES[brideCalc.nakshatraIndex ?? 0] || "Ashwini",
                            pada: (brideCalc.pada ?? 1) as number | "",
                          },
                          {
                            nakshatra: NAKSHATRA_NAMES[groomCalc.nakshatraIndex ?? 0] || "Ashwini",
                            pada: (groomCalc.pada ?? 1) as number | "",
                          },
                        );
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="finder-condition-footer">
              <button
                type="button"
                className="finder-cancel-btn"
                onClick={cancelSettingsDialog}
                title="Discard changes and close"
              >
                Cancel
              </button>
              <button
                type="button"
                className="finder-done-btn"
                onClick={applySettingsDialog}
                title="Apply conditions"
              >
                Done
              </button>
            </div>
          </dialog>
        )}

        {/* ==================================================================
          Modal: Manage Rules Profiles (Add, Edit, Delete, Sort, Import, Export)
         ================================================================== */}
        {isProfileManagerOpen && (
          <MatchFinderProfileManager
            isOpen={isProfileManagerOpen}
            onClose={() => setIsProfileManagerOpen(false)}
            profiles={profiles}
            activeProfileId={activeProfileId}
            isPresetTopic={activeTopicId === "preset"}
            onSelect={(id) => {
              handleSelectProfile(id);
              setIsProfileManagerOpen(false);
            }}
            onAdd={handleAddProfile}
            onUpdate={handleUpdateProfiles}
            onDelete={handleDeleteProfile}
            onImport={handleImportProfile}
            copyTargetTopics={topics.filter((t) => t.id !== "preset" && t.id !== activeTopicId)}
            onCopyToTopic={(sourceProfile, targetTopicId) => {
              const targetProfiles = readMatchProfiles(targetTopicId);
              const baseName = sourceProfile.name.trim() || "Copied Profile";
              const hasSame = targetProfiles.some((p) => p.name.toLowerCase() === baseName.toLowerCase());
              const nextName = hasSame ? `${baseName} (Copy)` : baseName;
              const copied: MatchProfile = {
                ...JSON.parse(JSON.stringify(sourceProfile)),
                id: `custom-profile-${Date.now()}`,
                name: nextName,
                isBuiltIn: false,
                sourceUrl: undefined,
                sourceKind: undefined,
              };
              writeMatchProfiles([...targetProfiles, copied], targetTopicId);
              if (typeof window !== "undefined") {
                window.dispatchEvent(new Event("ejataka-match-profiles-changed"));
              }
            }}
            onImportFromUrl={async (url, existingProfileId) => {
              const res = await importMatchProfileFromUrl(url, activeTopicId, existingProfileId);
              const nextProfiles = readMatchProfiles(res.topicId);
              setProfiles(nextProfiles);
              if (!existingProfileId) {
                handleSelectProfile(res.profileId);
              } else if (res.profileId === activeProfileId) {
                const updated = nextProfiles.find((p) => p.id === res.profileId);
                if (updated) {
                  setMarriageRules(updated.rules);
                  setBrideBhavaRules(updated.brideBhavaRules || {});
                  setGroomBhavaRules(updated.groomBhavaRules || {});
                  setBothBhavaRules(updated.bothBhavaRules || {});
                  if (updated.customRules) setCustomRules(updated.customRules);
                  setRulePolarity(updated.rulePolarity || {});
                }
              }
            }}
            onSyncAll={async () => {
              const { updatedCount } = await syncAllMatchProfiles(topics.map((t) => t.id));
              setProfiles(readMatchProfiles(activeTopicId));
              return updatedCount;
            }}
          />
        )}

        {mfSyncStatusMsg && (
          <div className="ja-toast" role="status" aria-live="polite">
            {mfSyncStatusMsg}
          </div>
        )}

        <dialog
          ref={mfSharedImportDialog}
          className="finder-condition-dialog ja-shared-import-dialog"
          aria-labelledby="mf-shared-import-title"
          onCancel={(e) => {
            e.preventDefault();
            if (!mfImportingSharedUrl) closeMfSharedImportDialog();
          }}
        >
          <form className="ja-shared-import-body" onSubmit={confirmMfSharedUrlImport}>
            <div className="ja-shared-import-header">
              <Download size={20} aria-hidden="true" />
              <h2 id="mf-shared-import-title">Import Shared Profile</h2>
            </div>
            <p className="ja-shared-import-subtitle">
              Choose which topic you want to save this shared Match Finder profile into:
            </p>
            {mfPendingImportUrl && (
              <p className="ja-shared-import-url">{mfPendingImportUrl}</p>
            )}
            <div className="ja-shared-import-fields">
              <label className="ja-shared-import-field">
                <span>Target Topic</span>
                <select
                  value={mfImportTargetTopicId}
                  onChange={(e) => {
                    setMfImportTargetTopicId(e.target.value);
                    setMfImportSharedError("");
                  }}
                  disabled={mfImportingSharedUrl}
                >
                  {topics
                    .filter((t) => t.id !== "preset")
                    .map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  <option value="__new__">+ Create New Topic...</option>
                </select>
              </label>
              {mfImportTargetTopicId === "__new__" && (
                <label className="ja-shared-import-field">
                  <span>New Topic Name</span>
                  <input
                    value={mfImportNewTopicName}
                    onChange={(e) => setMfImportNewTopicName(e.target.value)}
                    maxLength={80}
                    placeholder="e.g. Custom Matching Rules..."
                    disabled={mfImportingSharedUrl}
                    required
                  />
                </label>
              )}
            </div>
            {mfImportSharedError && <p role="alert" className="finder-error">{mfImportSharedError}</p>}
            <div className="ja-shared-import-actions">
              <button
                type="button"
                className="ja-shared-import-btn-secondary"
                onClick={closeMfSharedImportDialog}
                disabled={mfImportingSharedUrl}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="ja-shared-import-btn-primary"
                disabled={mfImportingSharedUrl}
              >
                {mfImportingSharedUrl ? "Importing..." : "Import Profile"}
              </button>
            </div>
          </form>
        </dialog>

        <AnalyzerTopicManager
          dialog={topicManagerRef}
          topics={topics}
          onAdd={(label) => {
            const created = addMatchTopic(topics, label);
            setTopics(created.topics);
            setActiveTopicId(created.topic.id);
            writeActiveMatchTopicId(created.topic.id);
          }}
          onUpdate={(next) => {
            const scopeById = new Map(topics.map((t) => [t.id, t.scope]));
            const merged = next.map((t) => ({ ...t, scope: scopeById.get(t.id) ?? "both" }));
            setTopics(merged);
            writeMatchTopics(merged);
            if (!merged.some((t) => t.id === activeTopicId) && merged.length > 0) {
              setActiveTopicId(merged[0].id);
              writeActiveMatchTopicId(merged[0].id);
            }
          }}
        />

        {/* ==================================================================
            Modal: Edit Birth Details (Unified BirthDetailsModal)
           ================================================================== */}
        <BirthDetailsModal
          isOpen={Boolean(activeModal)}
          title={activeModal === "bride" ? "✏️ Bride Details" : "✏️ Groom Details"}
          onClose={closeModal}
          showTabs
          activeTab={modalTab}
          onTabChange={(tab) => {
            setModalTab(tab);
            setModalMessage("");
          }}
          savedTabLabel={`Saved ${activeModal === "bride" ? "Female" : "Male"} Profiles (${filteredSavedProfiles.length})`}
          savedProfiles={filteredSavedProfiles}
          onLoadProfile={loadSavedProfile}
          onDeleteProfile={deleteSavedProfile}
          onNewProfile={startNewInModal}
          name={draftName}
          onNameChange={setDraftName}
          namePlaceholder={activeModal === "bride" ? "Bride Name" : "Groom Name"}
          gender={draftGender}
          onGenderChange={setDraftGender}
          date={draftDate}
          onDateChange={setDraftDate}
          time={draftTime}
          onTimeChange={setDraftTime}
          category={draftCategory}
          onCategoryChange={setDraftCategory}
          allCities={allCitiesList}
          cityKey={draftCityKey}
          onSelectCity={(key) => setDraftCityKey(key)}
          showManualCoords={draftShowManualCoords}
          onShowManualCoordsChange={setDraftShowManualCoords}
          manualPlaceName={draftManualPlaceName}
          onManualPlaceNameChange={setDraftManualPlaceName}
          manualLatitude={draftManualLat}
          onManualLatitudeChange={setDraftManualLat}
          manualLongitude={draftManualLon}
          onManualLongitudeChange={setDraftManualLon}
          manualTzOffset={draftManualTzOffset}
          onManualTzOffsetChange={setDraftManualTzOffset}
          displayPlace={
            draftShowManualCoords
              ? draftManualPlaceName || "Custom Place"
              : cityByKey(draftCityKey)?.name || draftManualPlaceName || "Place"
          }
          onOpenMap={() => setIsMapModalOpen(true)}
          gotram={draftGotram}
          gotraId={draftGotraId}
          onGotramChange={(text, gId) => {
            setDraftGotram(text);
            setDraftGotraId(gId);
          }}
          notes={draftNotes}
          onNotesChange={setDraftNotes}
          statusMessage={modalMessage}
          primaryActionLabel="Apply"
          onPrimaryAction={applyDetails}
          secondaryActionLabel="Save Profile"
          onSecondaryAction={saveProfileInModal}
        />

        {/* Map Location Modal */}
        <MapLocationModal
          isOpen={isMapModalOpen}
          onClose={() => setIsMapModalOpen(false)}
          currentCity={cityByKey(draftCityKey)}
          onSelectCity={(cityKey) => {
            setDraftCityKey(cityKey);
            const c = cityByKey(cityKey);
            setDraftManualPlaceName(c.name);
            setDraftManualLat(c.latitude);
            setDraftManualLon(c.longitude);
            setDraftManualTzOffset(utcOffsetHours(c.timeZone, new Date()));
            setIsMapModalOpen(false);
          }}
        />

        {/* Modal: South Indian Chart (D1 / D9) */}
        {chartModalTarget && (
          <div className="birth-modal-backdrop" onClick={() => setChartModalTarget(null)}>
            <div
              className="birth-modal chart-popup-modal"
              onClick={(e) => e.stopPropagation()}
              style={{ maxWidth: "520px" }}
            >
              <header className="birth-modal-header">
                <h2>
                  {chartModalTarget === "bride" ? bride.name : groom.name} — {chartDivision} Kundali
                </h2>
                <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                  <button
                    type="button"
                    className={`btn-division ${chartDivision === "D1" ? "is-active" : ""}`}
                    onClick={() => setChartDivision("D1")}
                    style={{
                      padding: "0.25rem 0.6rem",
                      borderRadius: "4px",
                      cursor: "pointer",
                      fontWeight: 600,
                      background: chartDivision === "D1" ? "#6366f1" : "transparent",
                      color: chartDivision === "D1" ? "#fff" : "inherit",
                      border: "1px solid #6366f1",
                    }}
                  >
                    D1
                  </button>
                  <button
                    type="button"
                    className={`btn-division ${chartDivision === "D9" ? "is-active" : ""}`}
                    onClick={() => setChartDivision("D9")}
                    style={{
                      padding: "0.25rem 0.6rem",
                      borderRadius: "4px",
                      cursor: "pointer",
                      fontWeight: 600,
                      background: chartDivision === "D9" ? "#6366f1" : "transparent",
                      color: chartDivision === "D9" ? "#fff" : "inherit",
                      border: "1px solid #6366f1",
                    }}
                  >
                    D9
                  </button>
                  <button
                    type="button"
                    className="birth-modal-close"
                    onClick={() => setChartModalTarget(null)}
                  >
                    ×
                  </button>
                </div>
              </header>

              <div style={{ padding: "1rem", display: "flex", justifyContent: "center" }}>
                {chartModalTarget && (() => {
                  const targetCalc = chartModalTarget === "bride" ? brideCalc : groomCalc;
                  const targetPerson = chartModalTarget === "bride" ? bride : groom;
                  if ("error" in targetCalc || !targetCalc.d1RasiMap) return null;

                  return (
                    <SouthIndianKundali
                      title={`${targetPerson.name} (${chartDivision})`}
                      divisionLabel={chartDivision}
                      centerTitle={chartDivision === "D1" ? "Rasi Chakra" : "Navamsha"}
                      rasiMap={
                        chartDivision === "D1"
                          ? targetCalc.d1RasiMap
                          : targetCalc.d9NavamshaMap || targetCalc.d1RasiMap
                      }
                      ascendantRasiIndex={
                        chartDivision === "D1"
                          ? targetCalc.ascendantRasiIndex || 0
                          : targetCalc.ascendantNavamshaRasiIndex || 0
                      }
                    />
                  );
                })()}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
