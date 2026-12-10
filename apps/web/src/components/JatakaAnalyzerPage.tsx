import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { ResultCardPolarity } from "../lib/jatakaExtendedConditions";
import { CheckCircle2, ChevronDown, ChevronUp, Code2, Copy, Download, HelpCircle, ListChecks, MessageSquare, Pencil, Plus, Printer, RefreshCw, Search, Settings, Sparkles, Users, X, XCircle } from "lucide-react";
import { buildAiContextMarkdown, buildClientBriefText } from "../lib/analyzerExportHelpers";
import {
  consumePendingWorkspacePreset,
  WORKSPACE_PRESET_EVENT,
  type WorkspacePreset,
} from "../lib/workspacePresets";
import DashaLifeTimeline from "./DashaLifeTimeline";
import { cityByKey, getAllCities } from "../engine/cities";
import { birthUtcOffsetHours } from "../lib/format";
import { displayBirthDate } from "../lib/profiles";
import {
  calculateJataka,
  computeDivisionalChart,
  computeTransitChart,
  DIVISIONAL_CHARTS,
  RASHI_NAMES,
} from "../lib/jataka";
import {
  buildWhatIfChart,
  extractCardVisualHighlights,
  getCardDashaTimingText,
} from "../lib/yogaInteractiveHelpers";
import {
  importJatakaProfileFromUrl,
  syncAllGithubProfiles,
} from "../lib/remotePresets";
import {
  addAnalyzerTopic,
  ASHTAKAVARGA_BAV_PLANETS,
  CUSTOM_CHART_OPTIONS,
  evaluateJatakaConditions,
  EXTENDED_CONDITION_GROUPS,
  filterAnalyzerRulesForProfile,
  findDashaAtDate,
  generate3PillarSutra,
  getJatakaConditionGroups,
  JATAKA_ANALYZER_PRESETS,
  JATAKA_CUSTOM_FIELD_GROUPS,
  mergeAnalyzerRulesForProfile,
  previewJatakaCustomRule,
  readAnalyzerActiveProfileId,
  readAnalyzerActiveTopicId,
  readAnalyzerCustomRules,
  readAnalyzerOverrides,
  readAnalyzerProfiles,
  readAnalyzerTopics,
  removeAnalyzerProfileOverrides,
  resolveAnalyzerConditions,
  saveAnalyzerOverrides,
  SUTRA_PRESET_TEMPLATES,
  writeAnalyzerActiveProfileId,
  writeAnalyzerActiveTopicId,
  writeAnalyzerCustomRules,
  writeAnalyzerProfiles,
  writeAnalyzerTopics,
  type AnalyzerConditionOverrides,
  type AnalyzerTopic,
} from "../lib/jatakaAnalyzer";
import { readBirthProfiles, type BirthProfile } from "../lib/profiles";
import { formatPlanetName, formatRashiName, readAppSettings } from "../lib/settings";
import { bhavaRuleConflict } from "../lib/sunriseBhavaRules";
import {
  customField,
  isCustomRuleList,
  type FinderCustomRule,
} from "../lib/sunriseCustomRules";
import type { SunriseEvent } from "../lib/sunriseEventRules";
import type { FinderConditionOverrides, FinderProfile } from "../lib/sunriseFinderConditions";
import AnalyzerTopicManager from "./AnalyzerTopicManager";
import {
  BATCH_VARGA_OPTIONS,
  computeVargaBatchMetrics,
  exportVargaBatchCsv,
  VARGA_FILTER_CONDITIONS,
  VARGA_FILTER_PLANETS,
  type VargaFilterCondition,
  type VargaFilterPlanet,
} from "../lib/vargaBatchResearch";
import FinderBhavaSettings from "./FinderBhavaSettings";
import FinderConditionGroups from "./FinderConditionGroups";
import FinderCustomRuleSettings from "./FinderCustomRuleSettings";
import FinderProfileManager from "./FinderProfileManager";
import JatakaAnalyzerHelp from "./JatakaAnalyzerHelp";
import SouthIndianKundali, { type ChartDropdownOption } from "./SouthIndianKundali";
import "../styles/jataka.css";
import "../styles/sunriseMuhurtha.css";
import "../styles/jatakaAnalyzer.css";

const DEFAULT_SAMPLE = {
  date: "1996-08-15",
  time: "10:30",
  cityKey: "bengaluru",
};

function resolveBadgeTone(status: "pass" | "fail", polarity?: ResultCardPolarity): { toneClass: string; tooltip: string } {
  if (!polarity) {
    return {
      toneClass: "tone-unset",
      tooltip: status === "pass" ? "Condition matched (polarity not set)" : "Condition not matched (polarity not set)",
    };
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
}

type ResultFilter = "all" | "pass" | "fail" | "favourable" | "challenging" | "neutral" | "unset";

const CHART_DROPDOWN_OPTIONS: ChartDropdownOption[] = [
  { key: 1, name: "Natal", code: "D1" },
  { key: 2, name: "Hora", code: "D2" },
  { key: 3, name: "Drekkana", code: "D3" },
  { key: 4, name: "Chaturthamsha", code: "D4" },
  { key: 7, name: "Saptamsha", code: "D7" },
  { key: 9, name: "Navamsha", code: "D9" },
  { key: 10, name: "Dashamsha", code: "D10" },
  { key: 12, name: "Dwadashamsha", code: "D12" },
  { key: 16, name: "Shodashamsha", code: "D16" },
  { key: 24, name: "Chaturvimshamsha", code: "D24" },
  { key: 30, name: "Trimshamsha", code: "D30" },
  { key: 60, name: "Shashtiamsha", code: "D60" },
  { key: "transit", name: "Transit", code: "T1" },
];

interface JatakaAnalyzerPageProps {
  onOpenRuleStudio?: () => void;
}

export default function JatakaAnalyzerPage({ onOpenRuleStudio }: JatakaAnalyzerPageProps = {}) {
  const [settings] = useState(readAppSettings);
  const [birthProfiles] = useState<BirthProfile[]>(readBirthProfiles);
  const [cities] = useState(getAllCities);

  // Horoscope input state (supports ?birthProfileId= from Quick Jump)
  const initialBirthProfile = useMemo(() => {
    try {
      const requestedId = new URLSearchParams(window.location.search).get("birthProfileId");
      if (requestedId) {
        const match = birthProfiles.find((bp) => bp.id === requestedId);
        if (match) return match;
      }
    } catch { /* ignore URL errors */ }
    return birthProfiles[0];
  }, [birthProfiles]);

  const [selectedBirthProfileId, setSelectedBirthProfileId] = useState<string>(() => initialBirthProfile?.id ?? "");
  const [date, setDate] = useState<string>(() => initialBirthProfile?.date ?? DEFAULT_SAMPLE.date);
  const [time, setTime] = useState<string>(() => initialBirthProfile?.time ?? DEFAULT_SAMPLE.time);
  const [cityKey, setCityKey] = useState<string>(() => initialBirthProfile?.cityKey || settings.defaultCityKey || DEFAULT_SAMPLE.cityKey);
  const [targetDate, setTargetDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [chartSelection, setChartSelection] = useState<number | "transit">(1);

  // Topic, Profile & Conditions state (persisted in localStorage)
  const [topics, setTopics] = useState<AnalyzerTopic[]>(readAnalyzerTopics);
  const [topicId, setTopicId] = useState<string>(() => {
    const initial = readAnalyzerTopics();
    return readAnalyzerActiveTopicId(initial);
  });
  const [profiles, setProfiles] = useState<FinderProfile[]>(() => readAnalyzerProfiles(topicId));
  const [activeProfileId, setActiveProfileId] = useState<string>(() => readAnalyzerActiveProfileId(topicId));
  const [customRules, setCustomRules] = useState<FinderCustomRule[]>(readAnalyzerCustomRules);
  const [topicOverrides, setTopicOverrides] = useState<Record<string, AnalyzerConditionOverrides>>(() => ({
    [`${topicId}:${readAnalyzerActiveProfileId(topicId)}`]: readAnalyzerOverrides(topicId, readAnalyzerActiveProfileId(topicId)),
  }));

  useEffect(() => {
    const refreshFromRemote = () => {
      const nextTopics = readAnalyzerTopics();
      setTopics(nextTopics);
      const nextTopicId = nextTopics.some((t) => t.id === topicId)
        ? topicId
        : nextTopics.find((t) => t.id === "preset")?.id ?? nextTopics[0]?.id ?? "preset";
      if (nextTopicId !== topicId) setTopicId(nextTopicId);
      const nextProfiles = readAnalyzerProfiles(nextTopicId);
      setProfiles(nextProfiles);
      const nextActiveId = readAnalyzerActiveProfileId(nextTopicId);
      setActiveProfileId(nextActiveId);
      setCustomRules(readAnalyzerCustomRules());
      setTopicOverrides((prev) => ({
        ...prev,
        [`${nextTopicId}:${nextActiveId}`]: readAnalyzerOverrides(nextTopicId, nextActiveId),
      }));
    };
    window.addEventListener("ejataka-remote-presets-updated", refreshFromRemote);
    return () => window.removeEventListener("ejataka-remote-presets-updated", refreshFromRemote);
  }, [topicId]);

  // UI state
  const [resultFilter, setResultFilter] = useState<ResultFilter>("all");
  const [cardFontScale, setCardFontScale] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem("ejataka-ja-card-font-scale"));
      return Number.isFinite(saved) && saved >= 0.8 && saved <= 1.6 ? saved : 1;
    } catch {
      return 1;
    }
  });
  const updateCardFontScale = (delta: number) => {
    setCardFontScale((prev) => {
      const next = Math.min(1.6, Math.max(0.8, Number((prev + delta).toFixed(2))));
      try {
        localStorage.setItem("ejataka-ja-card-font-scale", String(next));
      } catch { /* ignore storage errors */ }
      return next;
    });
  };
  const [showInlineConditions, setShowInlineConditions] = useState(false);
  const [birthBarCompact, setBirthBarCompact] = useState(false);
  const [summaryCopied, setSummaryCopied] = useState(false);
  const [briefCopied, setBriefCopied] = useState(false);
  const [aiCopied, setAiCopied] = useState(false);
  const [metaEditor, setMetaEditor] = useState<
    | { kind: "new-header"; level: 1 | 2 | 3 | 4; title: string; reference: string }
    | { kind: "edit-header"; id: string; level: 1 | 2 | 3 | 4; title: string; reference: string }
    | { kind: "edit-card"; id: string; originalTitle: string; customTitle: string; reference: string; explanation: string; polarity: ResultCardPolarity | "" }
    | null
  >(null);
  const metaDialog = useRef<HTMLDialogElement>(null);
  const [conditionSearchQuery, setConditionSearchQuery] = useState("");
  const [conditionActiveOnly, setConditionActiveOnly] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string>("");
  const inlineConditionsRef = useRef<HTMLDivElement>(null);
  const dialogConditionsRef = useRef<HTMLDivElement>(null);
  const [dialogSnapshot, setDialogSnapshot] = useState<{
    overrides: AnalyzerConditionOverrides;
    customRules: FinderCustomRule[];
  }>();

  const settingsDialog = useRef<HTMLDialogElement>(null);
  const topicManager = useRef<HTMLDialogElement>(null);
  const profileManager = useRef<HTMLDialogElement>(null);
  const batchDialog = useRef<HTMLDialogElement>(null);
  const helpDialog = useRef<HTMLDialogElement>(null);
  const sutraDialog = useRef<HTMLDialogElement>(null);
  const [sutraSubject, setSutraSubject] = useState("Kalatra");
  const [sutraHouse, setSutraHouse] = useState(7);
  const [sutraKaraka, setSutraKaraka] = useState("Venus");
  const [sutraMaitri, setSutraMaitri] = useState<"panchadha" | "natural">("panchadha");
  const [sutraPositive, setSutraPositive] = useState(false);
  const [sutraBhavatVarga, setSutraBhavatVarga] = useState(false);
  const [sutraDashaGochara, setSutraDashaGochara] = useState(false);
  const [sutraAppend, setSutraAppend] = useState(true);
  const organizeDialog = useRef<HTMLDialogElement>(null);
  const [organizeDraftOrder, setOrganizeDraftOrder] = useState<string[]>([]);
  const [draggedOrgId, setDraggedOrgId] = useState<string | null>(null);
  const [dragOverOrgId, setDragOverOrgId] = useState<string | null>(null);
  const [selectedResultId, setSelectedResultId] = useState<string | null>(null);
  const [whatIfOpen, setWhatIfOpen] = useState(false);
  const [whatIfOverrides, setWhatIfOverrides] = useState<Record<string, number>>({});
  const [syncingProfiles, setSyncingProfiles] = useState(false);
  const [syncStatusMsg, setSyncStatusMsg] = useState("");
  const sharedImportDialog = useRef<HTMLDialogElement>(null);
  const [pendingImportUrl, setPendingImportUrl] = useState<string | null>(null);
  const [importTargetTopicId, setImportTargetTopicId] = useState<string>("general");
  const [importNewTopicName, setImportNewTopicName] = useState("");
  const [importingSharedUrl, setImportingSharedUrl] = useState(false);
  const [importSharedError, setImportSharedError] = useState("");

  function clearSharedUrlParam() {
    const params = new URLSearchParams(window.location.search);
    if (!params.has("profileUrl")) return;
    params.delete("profileUrl");
    const nextQuery = params.toString();
    const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash}`;
    window.history.replaceState(null, "", nextUrl);
  }

  function closeSharedImportDialog() {
    sharedImportDialog.current?.close();
    setPendingImportUrl(null);
    setImportNewTopicName("");
    setImportSharedError("");
    clearSharedUrlParam();
  }

  async function confirmSharedUrlImport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pendingImportUrl || importingSharedUrl) return;
    let targetId = importTargetTopicId;
    let targetLabel = topics.find((t) => t.id === targetId)?.label ?? "General";

    if (targetId === "__new__") {
      const name = importNewTopicName.trim();
      if (!name) {
        setImportSharedError("Enter a name for the new topic.");
        return;
      }
      if (topics.some((t) => t.label.toLowerCase() === name.toLowerCase())) {
        setImportSharedError("A topic with that name already exists.");
        return;
      }
      const created = addAnalyzerTopic(topics, name);
      setTopics(created.topics);
      targetId = created.topic.id;
      targetLabel = created.topic.label;
    }

    setImportingSharedUrl(true);
    setImportSharedError("");
    try {
      const res = await importJatakaProfileFromUrl(pendingImportUrl, targetId);
      writeAnalyzerActiveTopicId(res.topicId);
      writeAnalyzerActiveProfileId(res.topicId, res.profileId);
      setTopicId(res.topicId);
      setProfiles(readAnalyzerProfiles(res.topicId));
      setActiveProfileId(res.profileId);
      setCustomRules(readAnalyzerCustomRules());
      setTopicOverrides((prev) => ({
        ...prev,
        [`${res.topicId}:${res.profileId}`]: readAnalyzerOverrides(res.topicId, res.profileId),
      }));
      setSyncStatusMsg(`✓ Imported "${res.label}" into ${targetLabel}`);
      setTimeout(() => setSyncStatusMsg(""), 4000);
      closeSharedImportDialog();
    } catch (err) {
      setImportSharedError(err instanceof Error ? err.message : "Failed to import profile URL.");
    } finally {
      setImportingSharedUrl(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedUrl = params.get("profileUrl");
    if (!sharedUrl) return;
    const nonPresetTopics = readAnalyzerTopics().filter((t) => t.id !== "preset");
    setPendingImportUrl(sharedUrl);
    setImportTargetTopicId(nonPresetTopics.find((t) => t.id === "general")?.id ?? nonPresetTopics[0]?.id ?? "__new__");
    setImportNewTopicName("");
    setImportSharedError("");
    sharedImportDialog.current?.showModal();
  }, []);
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchVarga, setBatchVarga] = useState<number>(9);
  const [batchFilterPlanet, setBatchFilterPlanet] = useState<VargaFilterPlanet>("Jupiter");
  const [batchFilterCondition, setBatchFilterCondition] = useState<VargaFilterCondition>("any");
  const [draggedResultId, setDraggedResultId] = useState<string | null>(null);
  const [dragOverResultId, setDragOverResultId] = useState<string | null>(null);

  const selectedBirthProfile = birthProfiles.find((p) => p.id === selectedBirthProfileId);
  const city = useMemo(() => cityByKey(cityKey), [cityKey]);

  const activeTopic = topics.find((t) => t.id === topicId) ?? topics[0];
  const topicLabel = activeTopic?.label ?? "General";
  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];
  const profileLabel = activeProfile?.label ?? "Default";
  const profileKey = `${topicId}:${activeProfileId}`;
  const overrides = topicOverrides[profileKey] ?? readAnalyzerOverrides(topicId, activeProfileId);
  const conditions = useMemo(
    () => resolveAnalyzerConditions(overrides, customRules, topicId),
    [overrides, customRules, topicId],
  );
  const conditionGroups = useMemo(getJatakaConditionGroups, []);
  const conflict = bhavaRuleConflict(conditions.bhavaRules);

  const handleSelectBirthProfile = (id: string) => {
    setSelectedBirthProfileId(id);
    const profile = birthProfiles.find((p) => p.id === id);
    if (profile) {
      setDate(profile.date);
      setTime(profile.time);
      setCityKey(profile.cityKey || settings.defaultCityKey || DEFAULT_SAMPLE.cityKey);
    }
  };

  function selectTopic(id: string) {
    setTopicId(id);
    writeAnalyzerActiveTopicId(id);
    const nextProfiles = readAnalyzerProfiles(id);
    setProfiles(nextProfiles);
    const storedActive = readAnalyzerActiveProfileId(id);
    const nextActive = nextProfiles.some((p) => p.id === storedActive) ? storedActive : (nextProfiles[0]?.id ?? "default");
    setActiveProfileId(nextActive);
    setTopicOverrides((prev) => ({
      ...prev,
      [`${id}:${nextActive}`]: readAnalyzerOverrides(id, nextActive),
    }));
    setActivePresetId("");
  }

  function selectProfile(id: string) {
    setActiveProfileId(id);
    writeAnalyzerActiveProfileId(topicId, id);
    setTopicOverrides((prev) => ({
      ...prev,
      [`${topicId}:${id}`]: readAnalyzerOverrides(topicId, id),
    }));
    setActivePresetId("");
  }

  // Apply Workspace Presets & Topic Jumps (from Ctrl+K Command Palette)
  useEffect(() => {
    const applyPreset = (preset: WorkspacePreset | null) => {
      if (!preset) return;
      if (preset.analyzerChart !== undefined) {
        setChartSelection(preset.analyzerChart);
      }
      if (preset.analyzerTopicHint) {
        const hint = preset.analyzerTopicHint.toLowerCase();
        const match = topics.find(
          (t) => t.id.toLowerCase().includes(hint) || t.label.toLowerCase().includes(hint),
        );
        if (match) {
          selectTopic(match.id);
        }
      }
    };

    applyPreset(consumePendingWorkspacePreset());
    const onPreset = (e: Event) => {
      const detail = (e as CustomEvent<WorkspacePreset>).detail;
      if (detail) {
        consumePendingWorkspacePreset();
        applyPreset(detail);
      }
    };
    const onTopicSelect = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (id && topics.some((t) => t.id === id)) {
        selectTopic(id);
      }
    };
    const onProfileSelect = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (id) {
        handleSelectBirthProfile(id);
      }
    };
    window.addEventListener(WORKSPACE_PRESET_EVENT, onPreset);
    window.addEventListener("ejataka-analyzer-topic-select", onTopicSelect);
    window.addEventListener("ejataka-analyzer-profile-select", onProfileSelect);
    return () => {
      window.removeEventListener(WORKSPACE_PRESET_EVENT, onPreset);
      window.removeEventListener("ejataka-analyzer-topic-select", onTopicSelect);
      window.removeEventListener("ejataka-analyzer-profile-select", onProfileSelect);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function addTopic(label: string) {
    const created = addAnalyzerTopic(topics, label);
    setTopics(created.topics);
    setTopicOverrides((prev) => ({ ...prev, [`${created.topic.id}:default`]: created.conditions }));
    selectTopic(created.topic.id);
  }

  function updateTopics(next: AnalyzerTopic[]) {
    writeAnalyzerTopics(next);
    setTopics(next);
    if (!next.some((t) => t.id === topicId)) {
      selectTopic(next.find((t) => t.id === "general")?.id ?? next[0].id);
    }
  }

  function addProfile(label: string, copyFromId: string) {
    if (topicId === "preset") return;
    const newId = `profile-${Date.now()}`;
    const newProfile: FinderProfile = { id: newId, label };
    const nextProfiles = [...profiles, newProfile];
    const sourceConditions = readAnalyzerOverrides(topicId, copyFromId);
    saveAnalyzerOverrides(topicId, sourceConditions, newId);
    writeAnalyzerProfiles(topicId, nextProfiles);
    setProfiles(nextProfiles);
    setTopicOverrides((prev) => ({ ...prev, [`${topicId}:${newId}`]: sourceConditions }));
    selectProfile(newId);
  }

  function updateProfiles(next: FinderProfile[]) {
    writeAnalyzerProfiles(topicId, next);
    setProfiles(next);
    if (!next.some((p) => p.id === activeProfileId)) {
      selectProfile(next[0]?.id ?? "default");
    }
  }

  function deleteProfile(id: string) {
    if (topicId === "preset") return;
    removeAnalyzerProfileOverrides(topicId, id);
    const next = profiles.filter((p) => p.id !== id);
    updateProfiles(next);
  }

  function importProfile(imported: FinderProfile) {
    if (topicId === "preset") return;
    const exists = profiles.some((p) => p.id === imported.id);
    const next = exists ? profiles.map((p) => (p.id === imported.id ? imported : p)) : [...profiles, imported];
    writeAnalyzerProfiles(topicId, next);
    setProfiles(next);
    selectProfile(imported.id);
  }

  function exportAnalyzerProfileBackup(profile: FinderProfile) {
    const conds = readAnalyzerOverrides(topicId, profile.id);
    const selectedIds = new Set(conds.customRuleIds ?? []);
    const includedCustomRules = customRules.filter(
      (r) => selectedIds.has(r.id) || r.events.length === 0 || r.events.includes(topicId as SunriseEvent),
    );
    return {
      type: "jataka-analyzer-single-profile",
      version: 1,
      topicId,
      topicLabel,
      profile,
      conditions: conds,
      customRules: includedCustomRules,
    };
  }

  function restoreAnalyzerProfileBackup(input: unknown): FinderProfile {
    const backup = (typeof input === "string"
      ? JSON.parse(input.replace(/^\uFEFF/, ""))
      : input) as Record<string, unknown> | null;
    if (
      !backup
      || typeof backup !== "object"
      || (backup.type !== "jataka-analyzer-single-profile" && backup.type !== "jataka-analyzer-profile" && backup.type !== "muhurtha-single-profile")
      || !backup.profile
      || typeof backup.profile !== "object"
      || typeof (backup.profile as { label?: unknown }).label !== "string"
      || !String((backup.profile as { label: string }).label).trim()
      || !backup.conditions
      || typeof backup.conditions !== "object"
    ) {
      throw new Error("Invalid Jataka Analyzer Profile Share Code or JSON file.");
    }

    const baseLabel = String((backup.profile as { label: string }).label).trim();
    let uniqueLabel = baseLabel;
    let counter = 1;
    while (profiles.some((p) => p.label.toLowerCase() === uniqueLabel.toLowerCase())) {
      counter += 1;
      uniqueLabel = `${baseLabel} (${counter})`;
    }

    const newId = `imported-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newProfile: FinderProfile = { id: newId, label: uniqueLabel };
    const importedConditions = backup.conditions as AnalyzerConditionOverrides;

    const neededRuleIds = new Set<string>(importedConditions.customRuleIds ?? []);
    const incomingRules = Array.isArray(backup.customRules)
      ? (backup.customRules as FinderCustomRule[]).filter((r) => r && typeof r.id === "string")
      : [];
    incomingRules.forEach((r) => neededRuleIds.add(r.id));

    if (neededRuleIds.size > 0) {
      let rulesChanged = false;
      const existingIds = new Set(customRules.map((r) => r.id));
      const updatedExisting = customRules.map((r) => {
        if (neededRuleIds.has(r.id) && r.events.length > 0 && !r.events.includes(topicId as SunriseEvent)) {
          rulesChanged = true;
          return { ...r, events: [...r.events, topicId as SunriseEvent] };
        }
        return r;
      });
      const targetKey = `${topicId}:${newId}`;
      const newRules = incomingRules
        .filter((r) => !existingIds.has(r.id))
        .map((r) => ({
          ...r,
          profileKey: targetKey,
          events: r.events.length === 0
            ? [topicId as SunriseEvent]
            : r.events.includes(topicId as SunriseEvent)
              ? r.events
              : [...r.events, topicId as SunriseEvent],
        }));
      for (const rule of newRules) {
        if (!isCustomRuleList([rule])) {
          const badClause = rule.groups?.flatMap((g) => g.clauses ?? []).find((c) => !customField(c.field));
          throw new Error(
            badClause
              ? `Invalid rule "${rule.name}": unsupported field "${badClause.field}".`
              : `Invalid rule "${rule.name}": check field, option value, or name/note length.`,
          );
        }
      }
      if (newRules.length > 0) rulesChanged = true;
      if (rulesChanged) {
        updateCustomRules([...updatedExisting, ...newRules]);
      }
    }

    saveAnalyzerOverrides(topicId, importedConditions, newId);
    setTopicOverrides((prev) => ({ ...prev, [`${topicId}:${newId}`]: importedConditions }));
    return newProfile;
  }

  function changeConditions(changes: Partial<AnalyzerConditionOverrides>) {
    setActivePresetId("");
    const next: AnalyzerConditionOverrides = {
      ...overrides,
      ...changes,
      options: changes.options ? { ...overrides.options, ...changes.options } : overrides.options,
      bhavaRules: changes.bhavaRules ? { ...overrides.bhavaRules, ...changes.bhavaRules } : overrides.bhavaRules,
    };
    setTopicOverrides((prev) => ({ ...prev, [profileKey]: next }));
    saveAnalyzerOverrides(topicId, next, activeProfileId);
  }

  function updateCustomRules(next: FinderCustomRule[]) {
    setCustomRules(next);
    writeAnalyzerCustomRules(next);
  }

  function openSettingsDialog() {
    setDialogSnapshot({
      overrides: JSON.parse(JSON.stringify(overrides)) as FinderConditionOverrides,
      customRules: JSON.parse(JSON.stringify(customRules)) as FinderCustomRule[],
    });
    settingsDialog.current?.showModal();
  }

  function cancelSettingsDialog() {
    if (dialogSnapshot) {
      setTopicOverrides((prev) => ({ ...prev, [profileKey]: dialogSnapshot.overrides }));
      saveAnalyzerOverrides(topicId, dialogSnapshot.overrides, activeProfileId);
      setCustomRules(dialogSnapshot.customRules);
      writeAnalyzerCustomRules(dialogSnapshot.customRules);
    }
    settingsDialog.current?.close();
  }

  function applyPreset(presetId: string) {
    const preset = JATAKA_ANALYZER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    const next: FinderConditionOverrides = { ...overrides, bhavaRules: preset.bhavaSelections };
    setTopicOverrides((prev) => ({ ...prev, [profileKey]: next }));
    saveAnalyzerOverrides(topicId, next, activeProfileId);
  }

  const chartState = useMemo(() => {
    try {
      const [year, month, day] = date.split("-").map(Number);
      const [hour, minute, second = 0] = (time || "12:00").split(":").map(Number);
      if (!year || !month || !day || Number.isNaN(hour) || Number.isNaN(minute)) {
        return { error: "Enter a valid birth date and time." };
      }
      const usesManual = Boolean(selectedBirthProfile?.manualCoords && selectedBirthProfile.date === date && selectedBirthProfile.time === time);
      const latitude = usesManual ? selectedBirthProfile?.latitude ?? city.latitude : city.latitude;
      const longitude = usesManual ? selectedBirthProfile?.longitude ?? city.longitude : city.longitude;
      const fixedOffset = usesManual ? selectedBirthProfile?.timezoneOffset ?? 5.5 : undefined;
      const tzOffsetHours = birthUtcOffsetHours(date, time, city.timeZone, fixedOffset);

      const chart = calculateJataka({
        year,
        month,
        day,
        hour,
        minute,
        second,
        tzOffsetHours,
        ayanamsha: settings.ayanamsha,
        latitude,
        longitude,
      });
      return {
        chart,
        latitude,
        longitude,
        tzOffsetHours,
        placeLabel: usesManual ? selectedBirthProfile?.placeName || city.name : city.name,
      };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Could not calculate chart." };
    }
  }, [date, time, city, selectedBirthProfile, settings.ayanamsha]);

  const targetDateObj = useMemo(() => {
    const parsed = targetDate ? new Date(`${targetDate}T12:00:00`) : new Date();
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }, [targetDate]);

  const transitChart = useMemo(() => {
    if (!chartState.chart) return null;
    try {
      return computeTransitChart({
        date: targetDateObj,
        latitude: chartState.latitude,
        longitude: chartState.longitude,
        ayanamsha: settings.ayanamsha,
      });
    } catch {
      return null;
    }
  }, [chartState.chart, chartState.latitude, chartState.longitude, targetDateObj, settings.ayanamsha]);

  const effectiveChart = useMemo(
    () => (chartState.chart ? buildWhatIfChart(chartState.chart, whatIfOverrides) : null),
    [chartState.chart, whatIfOverrides],
  );

  const whatIfActiveCount = Object.keys(whatIfOverrides).length;

  const displayedChart = useMemo(() => {
    if (!effectiveChart) return null;
    if (chartSelection === "transit" && transitChart) {
      return {
        title: "Transit Chart",
        divisionLabel: "T1",
        centerTitle: "Transit",
        rasiMap: transitChart.t1RasiMap,
        ascendantRasiIndex: effectiveChart.ascendant.rasiIndex,
        showDegrees: true,
      };
    }
    const varga = typeof chartSelection === "number" ? chartSelection : 1;
    const info = DIVISIONAL_CHARTS.find((c) => c.varga === varga) ?? DIVISIONAL_CHARTS[0];
    if (varga === 1) {
      return {
        title: whatIfActiveCount > 0 ? "Rashi Chart (What-If)" : "Rashi Chart",
        divisionLabel: "D1",
        centerTitle: whatIfActiveCount > 0 ? "What-If" : "Rashi",
        rasiMap: effectiveChart.d1RasiMap,
        ascendantRasiIndex: effectiveChart.ascendant.rasiIndex,
        showDegrees: true,
      };
    }
    if (varga === 9) {
      return {
        title: `${info.name} Chart (D9)`,
        divisionLabel: "D9",
        centerTitle: info.name,
        rasiMap: effectiveChart.d9NavamshaMap,
        ascendantRasiIndex: effectiveChart.ascendant.navamshaRasiIndex,
        showDegrees: false,
      };
    }
    const div = computeDivisionalChart(varga, effectiveChart.ascendant, effectiveChart.planets);
    return {
      title: `${info.name} Chart (${info.label})`,
      divisionLabel: info.label,
      centerTitle: info.name,
      rasiMap: div.rasiMap,
      ascendantRasiIndex: div.ascendantRasiIndex,
      showDegrees: false,
    };
  }, [effectiveChart, chartSelection, transitChart, whatIfActiveCount]);

  const activeDasha = useMemo(
    () => (effectiveChart ? findDashaAtDate(effectiveChart, targetDateObj) : null),
    [effectiveChart, targetDateObj],
  );

  const analysis = useMemo(() => {
    if (!effectiveChart) return null;
    return evaluateJatakaConditions(
      effectiveChart,
      conditions,
      customRules,
      topicId,
      { planetNaming: settings.planetNaming, rashiNaming: settings.rashiNaming },
      overrides,
      transitChart,
      targetDateObj,
    );
  }, [effectiveChart, conditions, customRules, topicId, settings.planetNaming, settings.rashiNaming, overrides, transitChart, targetDateObj]);

  const activeHighlights = useMemo(
    () => (selectedResultId && effectiveChart ? extractCardVisualHighlights(selectedResultId, customRules, effectiveChart) : null),
    [selectedResultId, customRules, effectiveChart],
  );

  const orderedEntries = useMemo(() => {
    if (!analysis) return [];
    type ResultEntry =
      | { kind: "item"; id: string; item: (typeof analysis.items)[number] }
      | { kind: "header"; id: string; title: string; level: 1 | 2 | 3 | 4; reference?: string };
    const entries: ResultEntry[] = [
      ...analysis.items.map((item) => ({ kind: "item" as const, id: item.id, item })),
      ...(overrides?.resultHeaders ?? []).map((h) => ({
        kind: "header" as const,
        id: h.id,
        title: h.title,
        level: (h.level ?? 3) as 1 | 2 | 3 | 4,
        reference: h.reference,
      })),
    ];
    const savedOrder = overrides?.resultOrder;
    if (!savedOrder || savedOrder.length === 0) return entries;
    const rank = new Map(savedOrder.map((id, idx) => [id, idx]));
    return [...entries].sort((a, b) => {
      const ra = rank.get(a.id);
      const rb = rank.get(b.id);
      if (ra !== undefined && rb !== undefined) return ra - rb;
      if (ra !== undefined) return -1;
      if (rb !== undefined) return 1;
      return 0;
    });
  }, [analysis, overrides?.resultOrder, overrides?.resultHeaders]);

  const filteredEntries = useMemo(() => {
    if (resultFilter === "all") return orderedEntries;
    if (resultFilter === "pass" || resultFilter === "fail") {
      return orderedEntries.filter((entry) => entry.kind === "item" && entry.item.status === resultFilter);
    }
    const targetTone = `tone-${resultFilter}`;
    return orderedEntries.filter((entry) => {
      if (entry.kind !== "item") return false;
      const pol = overrides?.resultCardMeta?.[entry.item.id]?.polarity;
      return resolveBadgeTone(entry.item.status, pol).toneClass === targetTone;
    });
  }, [orderedEntries, resultFilter, overrides?.resultCardMeta]);

  const handleAddSectionHeader = (level: 1 | 2 | 3 | 4) => {
    setMetaEditor({ kind: "new-header", level, title: "", reference: "" });
    metaDialog.current?.showModal();
  };

  const handleEditSectionHeader = (header: { id: string; title: string; level: 1 | 2 | 3 | 4; reference?: string }) => {
    setMetaEditor({
      kind: "edit-header",
      id: header.id,
      level: header.level,
      title: header.title,
      reference: header.reference ?? "",
    });
    metaDialog.current?.showModal();
  };

  const handleEditCardMeta = (itemId: string, originalTitle: string) => {
    const existing = overrides?.resultCardMeta?.[itemId];
    setMetaEditor({
      kind: "edit-card",
      id: itemId,
      originalTitle,
      customTitle: existing?.customTitle ?? "",
      reference: existing?.reference ?? "",
      explanation: existing?.explanation ?? "",
      polarity: existing?.polarity ?? "",
    });
    metaDialog.current?.showModal();
  };

  const handleSaveMetaEditor = (e: FormEvent) => {
    e.preventDefault();
    if (!metaEditor) return;
    if (metaEditor.kind === "new-header") {
      const title = metaEditor.title.trim();
      if (!title) return;
      const reference = metaEditor.reference.trim() || undefined;
      const id = `header:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const nextHeaders = [...(overrides?.resultHeaders ?? []), { id, title, level: metaEditor.level, reference }];
      const currentOrder = orderedEntries.map((entry) => entry.id);
      changeConditions({ resultHeaders: nextHeaders, resultOrder: [...currentOrder, id] });
    } else if (metaEditor.kind === "edit-header") {
      const title = metaEditor.title.trim();
      if (!title) return;
      const reference = metaEditor.reference.trim() || undefined;
      const nextHeaders = (overrides?.resultHeaders ?? []).map((h) =>
        h.id === metaEditor.id ? { ...h, title, reference } : h,
      );
      changeConditions({ resultHeaders: nextHeaders });
    } else {
      const customTitle = metaEditor.customTitle.trim() || undefined;
      const reference = metaEditor.reference.trim() || undefined;
      const explanation = metaEditor.explanation.trim() || undefined;
      const polarity = metaEditor.polarity || undefined;
      const nextMeta = { ...(overrides?.resultCardMeta ?? {}) };
      if (!customTitle && !reference && !explanation && !polarity) {
        delete nextMeta[metaEditor.id];
      } else {
        nextMeta[metaEditor.id] = { customTitle, reference, explanation, polarity };
      }
      changeConditions({ resultCardMeta: nextMeta });
    }
    metaDialog.current?.close();
    setMetaEditor(null);
  };

  const handleDeleteSectionHeader = (headerId: string) => {
    const nextHeaders = (overrides?.resultHeaders ?? []).filter((h) => h.id !== headerId);
    const nextOrder = (overrides?.resultOrder ?? []).filter((id) => id !== headerId);
    changeConditions({ resultHeaders: nextHeaders, resultOrder: nextOrder });
  };

  const handleRemoveResultCard = (itemId: string, displayTitle: string) => {
    if (!window.confirm(`Remove "${displayTitle}" from active conditions?`)) return;

    const nextOrder = (overrides?.resultOrder ?? []).filter((id) => id !== itemId);
    const nextMeta = { ...(overrides?.resultCardMeta ?? {}) };
    delete nextMeta[itemId];
    const baseCleanup: Partial<AnalyzerConditionOverrides> = {
      resultOrder: nextOrder,
      resultCardMeta: nextMeta,
    };

    if (itemId.startsWith("panchanga-")) {
      const key = itemId.slice("panchanga-".length);
      if (key === "tithi" || key === "nakshatra" || key === "vara" || key === "yoga" || key === "karana") {
        changeConditions({ ...baseCleanup, [key]: false });
      }
      return;
    }

    if (itemId.startsWith("bhava-")) {
      const ruleKey = itemId.slice("bhava-".length);
      const nextBhava = { ...(overrides?.bhavaRules ?? conditions.bhavaRules) };
      delete nextBhava[ruleKey];
      changeConditions({
        ...baseCleanup,
        bhavaRules: nextBhava,
      });
      return;
    }

    if (itemId.startsWith("custom-")) {
      const ruleId = itemId.slice("custom-".length);
      const currentIds =
        overrides?.customRuleIds ??
        customRules.filter((r) => r.events.includes(topicId as SunriseEvent)).map((r) => r.id);
      changeConditions({
        ...baseCleanup,
        customRuleIds: currentIds.filter((id) => id !== ruleId),
      });
      return;
    }

    if (itemId.startsWith("strength-sav-")) {
      const suffix = itemId.slice("strength-sav-".length);
      const houseNum = Number(suffix);
      if (Number.isInteger(houseNum) && houseNum >= 1 && houseNum <= 12) {
        changeConditions({
          ...baseCleanup,
          savHouses: (overrides?.savHouses ?? []).filter((h) => h !== houseNum),
        });
        return;
      }
    }

    if (itemId.startsWith("strength-bav-")) {
      const suffix = itemId.slice("strength-bav-".length);
      if ((ASHTAKAVARGA_BAV_PLANETS as readonly string[]).includes(suffix)) {
        changeConditions({
          ...baseCleanup,
          bavPlanets: (overrides?.bavPlanets ?? []).filter((p) => p !== suffix),
        });
        return;
      }
    }

    const EXTENDED_ID_MAP: Record<string, keyof AnalyzerConditionOverrides> = {
      "special-balarishta": "balarishta",
      "special-nakshatra-pada-dosha": "nakshatraPadaDosha",
      "special-vargottama-lagna": "vargottamaLagna",
      "special-shubha-kartari-lagna": "shubhaKartariLagna",
      "special-no-papa-kartari-lagna": "noPapaKartariLagna",
      "special-gajakesari": "gajakesariYoga",
      "special-budhaditya": "budhadityaYoga",
      "special-pancha-mahapurusha": "panchaMahapurusha",
      "special-no-kemadruma": "noKemadruma",
      "special-neecha-bhanga": "neechaBhanga",
      "special-no-graha-yuddha": "noGrahaYuddha",
      "varga-d9-benefics-kendra": "d9BeneficsKendra",
      "varga-d9-lagna-lord": "d9LagnaLordKendraTrikona",
      "varga-d9-moon": "d9MoonKendraTrikona",
      "varga-pushkara-lagna": "pushkaraNavamshaLagna",
      "varga-pushkara-benefics": "pushkaraNavamshaBenefics",
      "strength-shadbala-lagna-lord": "shadbalaLagnaLord",
      "strength-bav-lagna-lord": "bavLagnaLord4",
      "strength-bav-debilitated": "bavDebilitated4",
      "strength-sav-kendra-gt-dusthana": "savKendraGtDusthana",
      "strength-sav-trikona-gt-dusthana": "savTrikonaGtDusthana",
      "strength-sav-1-gt-6": "sav1Gt6",
      "strength-sav-11-gt-12": "sav11Gt12",
      "transit-guru-favorable": "transitGuruFavorable",
      "transit-shani-favorable": "transitShaniFavorable",
      "transit-no-sade-sati": "noSadeSati",
      "transit-no-ashtama-shani": "noAshtamaShani",
      "transit-doubleTransitLagna": "doubleTransitLagna",
      "transit-doubleTransit10th": "doubleTransit10th",
      "transit-doubleTransit7th": "doubleTransit7th",
      "dasha-md-kendra-trikona": "mdLordKendraTrikona",
      "dasha-ad-kendra-trikona": "adLordKendraTrikona",
      "dasha-md-not-dusthana": "mdLordNotDusthana",
      "dasha-ad-not-dusthana": "adLordNotDusthana",
      "dasha-md-benefic": "mdBenefic",
      "dasha-md-ad-mutual": "mdAdMutualKendraTrikona",
    };

    const flagKey = EXTENDED_ID_MAP[itemId];
    if (flagKey) {
      changeConditions({ ...baseCleanup, [flagKey]: false });
    }
  };

  const handleDropResultCard = (targetId: string) => {
    if (!draggedResultId || draggedResultId === targetId) {
      setDraggedResultId(null);
      setDragOverResultId(null);
      return;
    }
    const currentOrder = orderedEntries.map((entry) => entry.id);
    const fromIdx = currentOrder.indexOf(draggedResultId);
    const toIdx = currentOrder.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggedResultId(null);
      setDragOverResultId(null);
      return;
    }
    const nextOrder = [...currentOrder];
    const [moved] = nextOrder.splice(fromIdx, 1);
    nextOrder.splice(toIdx, 0, moved);
    changeConditions({ resultOrder: nextOrder });
    setDraggedResultId(null);
    setDragOverResultId(null);
  };

  const passRate = analysis && analysis.totalCount > 0
    ? Math.round((analysis.passedCount / analysis.totalCount) * 100)
    : 0;

  const polarityCounts = useMemo(() => {
    const counts = { favourable: 0, challenging: 0, neutral: 0, unset: 0 };
    if (!analysis) return counts;
    for (const item of analysis.items) {
      const pol = overrides?.resultCardMeta?.[item.id]?.polarity;
      const { toneClass } = resolveBadgeTone(item.status, pol);
      if (toneClass === "tone-favourable") counts.favourable += 1;
      else if (toneClass === "tone-challenging") counts.challenging += 1;
      else if (toneClass === "tone-neutral") counts.neutral += 1;
      else counts.unset += 1;
    }
    return counts;
  }, [analysis, overrides?.resultCardMeta]);

  const clearAllConditions = () => {
    if (
      !window.confirm(
        `All conditions saved in profile "${profileLabel}" (${topicLabel}) will be cleared. Do you want to continue?`,
      )
    ) {
      return;
    }
    setActivePresetId("");
    const empty: AnalyzerConditionOverrides = { bhavaRules: {} };
    setTopicOverrides((prev) => ({ ...prev, [profileKey]: empty }));
    saveAnalyzerOverrides(topicId, empty, activeProfileId);
    const remainingCustomRules = customRules.filter(
      (r) => r.events.length > 0 && !r.events.includes(topicId as never),
    );
    if (remainingCustomRules.length !== customRules.length) {
      updateCustomRules(remainingCustomRules);
    }
  };

  const batchResults = useMemo(() => {
    if (!batchOpen) return [];
    return birthProfiles
      .map((bp) => {
        try {
          const bpCity = cityByKey(bp.cityKey || settings.defaultCityKey || DEFAULT_SAMPLE.cityKey);
          const usesManual = Boolean(bp.manualCoords);
          const lat = usesManual ? bp.latitude ?? bpCity.latitude : bpCity.latitude;
          const lon = usesManual ? bp.longitude ?? bpCity.longitude : bpCity.longitude;
          const fixedOffset = usesManual ? bp.timezoneOffset ?? 5.5 : undefined;
          const tz = birthUtcOffsetHours(bp.date, bp.time, bpCity.timeZone, fixedOffset);
          const [y, m, d] = bp.date.split("-").map(Number);
          const [h, min, s = 0] = (bp.time || "12:00").split(":").map(Number);
          const bpChart = calculateJataka({
            year: y,
            month: m,
            day: d,
            hour: h,
            minute: min,
            second: s,
            tzOffsetHours: tz,
            ayanamsha: settings.ayanamsha,
            latitude: lat,
            longitude: lon,
          });
          const bpTransit = computeTransitChart({
            date: targetDateObj,
            latitude: lat,
            longitude: lon,
            ayanamsha: settings.ayanamsha,
          });
          const res = evaluateJatakaConditions(
            bpChart,
            conditions,
            customRules,
            topicId,
            { planetNaming: settings.planetNaming, rashiNaming: settings.rashiNaming },
            overrides,
            bpTransit,
            targetDateObj,
          );
          const vargaMetrics = computeVargaBatchMetrics({
            chart: bpChart,
            varga: batchVarga,
            filterPlanet: batchFilterPlanet,
            filterCondition: batchFilterCondition,
            planetNaming: settings.planetNaming,
            rashiNaming: settings.rashiNaming,
          });
          const rate = res.totalCount > 0 ? Math.round((res.passedCount / res.totalCount) * 100) : 0;
          return {
            profile: bp,
            lagna: formatRashiName(bpChart.ascendant.rasiIndex, settings.rashiNaming),
            moonRashi: formatRashiName(bpChart.moonPosition.rasiIndex, settings.rashiNaming),
            vargaLagna: vargaMetrics.vargaLagnaName,
            focusSummary: vargaMetrics.focusPlanetSummary,
            vargottama: vargaMetrics.vargottamaNames.join(", ") || "None",
            matchesFilter: vargaMetrics.matchesFilter,
            passedCount: res.passedCount,
            totalCount: res.totalCount,
            passRate: rate,
          };
        } catch {
          return {
            profile: bp,
            lagna: "-",
            moonRashi: "-",
            vargaLagna: "-",
            focusSummary: "-",
            vargottama: "-",
            matchesFilter: batchFilterCondition === "any",
            passedCount: 0,
            totalCount: 0,
            passRate: -1,
          };
        }
      })
      .sort((a, b) => b.passRate - a.passRate || b.passedCount - a.passedCount);
  }, [
    batchOpen,
    birthProfiles,
    settings.defaultCityKey,
    settings.ayanamsha,
    settings.planetNaming,
    settings.rashiNaming,
    targetDateObj,
    conditions,
    customRules,
    topicId,
    overrides,
    batchVarga,
    batchFilterPlanet,
    batchFilterCondition,
  ]);

  const filteredBatchResults = useMemo(
    () => batchResults.filter((row) => row.matchesFilter),
    [batchResults],
  );

  const renderConditionsEditor = (scopeKey: string) => (
    <>
      <div className="finder-filter-toolbar">
        <div className="finder-search-input-wrapper">
          <Search size={16} className="finder-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="finder-condition-search-input"
            placeholder="Search conditions, planets, bhavas, tithi..."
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
            onClick={() => { setConditionSearchQuery(""); setConditionActiveOnly(false); }}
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
          {["Tithi", "Nakshatra", "Lagna", "Guru", "Transit", "Dasha", "D9"].map((chip) => (
            <button
              key={chip}
              type="button"
              className={`finder-chip ${conditionSearchQuery.toLowerCase() === chip.toLowerCase() ? "active" : ""}`}
              onClick={() => {
                setConditionActiveOnly(false);
                setConditionSearchQuery((current) => current.toLowerCase() === chip.toLowerCase() ? "" : chip);
              }}
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      {(() => {
        const renderExtendedGroup = (
          cat: (typeof EXTENDED_CONDITION_GROUPS)[number]["category"],
          serialNumber: number,
        ) => {
          const group = EXTENDED_CONDITION_GROUPS.find((g) => g.category === cat);
          if (!group) return null;
          const { title, conditions: groupConditions } = group;
          const query = conditionSearchQuery.trim().toLowerCase();
          const filtered = groupConditions.filter(({ key, label }) => {
            if (conditionActiveOnly && !overrides?.[key]) return false;
            if (!query) return true;
            return label.toLowerCase().includes(query) || key.toLowerCase().includes(query) || title.toLowerCase().includes(query);
          });
          if (filtered.length === 0) return null;
          const enabledCount = groupConditions.filter(({ key }) => Boolean(overrides?.[key])).length;
          return (
            <details key={`${scopeKey}-${title}`} className="finder-condition-group" open={Boolean(query || conditionActiveOnly) ? true : undefined}>
              <summary>
                {serialNumber}. {title} <span>{enabledCount} / {groupConditions.length} enabled</span>
              </summary>
              {filtered.map(({ key, label }) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={Boolean(overrides?.[key])}
                    onChange={(event) => changeConditions({ [key]: event.target.checked })}
                  />
                  {label}
                </label>
              ))}
            </details>
          );
        };

        return (
          <>
            <FinderConditionGroups
              key={`${scopeKey}-groups-${topicId}-${activeProfileId}`}
              groups={conditionGroups}
              conditions={conditions}
              onChange={changeConditions}
              searchQuery={conditionSearchQuery}
              activeOnly={conditionActiveOnly}
              startNumber={1}
            />

            <FinderBhavaSettings
              key={`${scopeKey}-bhava-main-${topicId}-${activeProfileId}`}
              selections={conditions.bhavaRules}
              onChange={(key, selection) => changeConditions({ bhavaRules: { ...overrides?.bhavaRules, [key]: selection } })}
              searchQuery={conditionSearchQuery}
              activeOnly={conditionActiveOnly}
              onlyCategories={["placement", "rashi", "conjunction", "aspect", "avastha"]}
              startNumber={2}
            />

            {renderExtendedGroup("varga", 7)}
            {renderExtendedGroup("dasha", 8)}
            {renderExtendedGroup("transit", 9)}
            {renderExtendedGroup("strength", 10)}

            {(() => {
              const query = conditionSearchQuery.trim().toLowerCase();
              const savHouses = overrides?.savHouses ?? [
                ...(overrides?.savLagna28 ? [1] : []),
                ...(overrides?.sav10th28 ? [10] : []),
                ...(overrides?.sav11th28 ? [11] : []),
              ];
              const bavPlanets = overrides?.bavPlanets ?? [
                ...(overrides?.bavGuru4 ? ["Jupiter"] : []),
                ...(overrides?.bavMoon4 ? ["Moon"] : []),
              ];
              const savMin = overrides?.savMinBindus ?? 28;
              const bavMin = overrides?.bavMinBindus ?? 4;
              const enabledCount =
                savHouses.length +
                bavPlanets.length +
                (overrides?.bavLagnaLord4 ? 1 : 0) +
                (overrides?.bavDebilitated4 ? 1 : 0) +
                (overrides?.savKendraGtDusthana ? 1 : 0) +
                (overrides?.savTrikonaGtDusthana ? 1 : 0) +
                (overrides?.sav1Gt6 ? 1 : 0) +
                (overrides?.sav11Gt12 ? 1 : 0);
              const matchesSection = !query || "ashtakavarga sav bav bindus kendra trikona dusthana roga labha".includes(query) ||
                ASHTAKAVARGA_BAV_PLANETS.some((p) => formatPlanetName(p, settings.planetNaming).toLowerCase().includes(query));
              if (conditionActiveOnly && enabledCount === 0) return null;
              if (!matchesSection) return null;

              return (
                <details
                  key={`${scopeKey}-ashtakavarga`}
                  className="finder-condition-group"
                  open={Boolean(query || conditionActiveOnly) ? true : undefined}
                >
                  <summary>
                    11. Ashtakavarga (SAV &amp; BAV) <span>{enabledCount} enabled</span>
                  </summary>
                  <div className="ja-av-section">
                    <div className="ja-av-row">
                      <strong>SAV Minimum Bindus:</strong>
                      <select
                        value={savMin}
                        onChange={(e) => changeConditions({ savMinBindus: Number(e.target.value) })}
                      >
                        {[22, 24, 25, 26, 28, 30, 32, 34].map((n) => (
                          <option key={n} value={n}>{n}+</option>
                        ))}
                      </select>
                    </div>
                    <div className="ja-av-grid">
                      {Array.from({ length: 12 }, (_, idx) => idx + 1).map((house) => {
                        const checked = savHouses.includes(house);
                        if (conditionActiveOnly && !checked) return null;
                        return (
                          <label key={`sav-${house}`}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? Array.from(new Set([...savHouses, house]))
                                  : savHouses.filter((h) => h !== house);
                                changeConditions({
                                  savHouses: next,
                                  savLagna28: false,
                                  sav10th28: false,
                                  sav11th28: false,
                                });
                              }}
                            />
                            House {house}
                          </label>
                        );
                      })}
                    </div>

                    <div className="ja-av-row">
                      <strong>BAV Minimum Bindus:</strong>
                      <select
                        value={bavMin}
                        onChange={(e) => changeConditions({ bavMinBindus: Number(e.target.value) })}
                      >
                        {[3, 4, 5, 6].map((n) => (
                          <option key={n} value={n}>{n}+</option>
                        ))}
                      </select>
                    </div>
                    <div className="ja-av-grid">
                      {ASHTAKAVARGA_BAV_PLANETS.map((planet) => {
                        const checked = bavPlanets.includes(planet);
                        if (conditionActiveOnly && !checked) return null;
                        return (
                          <label key={`bav-${planet}`}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? Array.from(new Set([...bavPlanets, planet]))
                                  : bavPlanets.filter((p) => p !== planet);
                                changeConditions({
                                  bavPlanets: next,
                                  bavGuru4: false,
                                  bavMoon4: false,
                                });
                              }}
                            />
                            {formatPlanetName(planet, settings.planetNaming)}
                          </label>
                        );
                      })}
                    </div>
                    {(!conditionActiveOnly || overrides?.bavLagnaLord4) && (
                      <label>
                        <input
                          type="checkbox"
                          checked={Boolean(overrides?.bavLagnaLord4)}
                          onChange={(e) => changeConditions({ bavLagnaLord4: e.target.checked })}
                        />
                        Lagna Lord BAV &gt;= {bavMin} Bindus
                      </label>
                    )}
                    {(!conditionActiveOnly || overrides?.bavDebilitated4) && (
                      <label>
                        <input
                          type="checkbox"
                          checked={Boolean(overrides?.bavDebilitated4)}
                          onChange={(e) => changeConditions({ bavDebilitated4: e.target.checked })}
                        />
                        Debilitated Planet BAV &gt;= {bavMin} Bindus (Neecha mitigation)
                      </label>
                    )}
                    {(!conditionActiveOnly || overrides?.savKendraGtDusthana) && (
                      <label>
                        <input
                          type="checkbox"
                          checked={Boolean(overrides?.savKendraGtDusthana)}
                          onChange={(e) => changeConditions({ savKendraGtDusthana: e.target.checked })}
                        />
                        SAV: Kendra (4+7+10) &gt; Dusthana (6+8+12)
                      </label>
                    )}
                    {(!conditionActiveOnly || overrides?.savTrikonaGtDusthana) && (
                      <label>
                        <input
                          type="checkbox"
                          checked={Boolean(overrides?.savTrikonaGtDusthana)}
                          onChange={(e) => changeConditions({ savTrikonaGtDusthana: e.target.checked })}
                        />
                        SAV: Trikona (1+5+9) &gt; Dusthana (6+8+12)
                      </label>
                    )}
                    {(!conditionActiveOnly || overrides?.sav1Gt6) && (
                      <label>
                        <input
                          type="checkbox"
                          checked={Boolean(overrides?.sav1Gt6)}
                          onChange={(e) => changeConditions({ sav1Gt6: e.target.checked })}
                        />
                        SAV: House 1 (Lagna) &gt; House 6 (Roga)
                      </label>
                    )}
                    {(!conditionActiveOnly || overrides?.sav11Gt12) && (
                      <label>
                        <input
                          type="checkbox"
                          checked={Boolean(overrides?.sav11Gt12)}
                          onChange={(e) => changeConditions({ sav11Gt12: e.target.checked })}
                        />
                        SAV: House 11 (Labha) &gt; House 12 (Vyaya)
                      </label>
                    )}
                  </div>
                </details>
              );
            })()}
            {renderExtendedGroup("special", 12)}

            <FinderBhavaSettings
              key={`${scopeKey}-bhava-shuddhi-${topicId}-${activeProfileId}`}
              selections={conditions.bhavaRules}
              onChange={(key, selection) => changeConditions({ bhavaRules: { ...overrides?.bhavaRules, [key]: selection } })}
              searchQuery={conditionSearchQuery}
              activeOnly={conditionActiveOnly}
              onlyCategories={["shuddhi"]}
              startNumber={13}
            />
          </>
        );
      })()}
      {(() => {
        const visibleProfileRules = filterAnalyzerRulesForProfile(customRules, topicId, activeProfileId);
        const selectedRuleIds =
          overrides.customRuleIds ??
          visibleProfileRules
            .filter((r) => r.events.length === 0 || r.events.includes(topicId as SunriseEvent))
            .map((r) => r.id);
        return (
          <FinderCustomRuleSettings
            key={`${scopeKey}-custom-${topicId}-${activeProfileId}`}
            titlePrefix="14. "
            rules={visibleProfileRules}
            selectedRuleIds={selectedRuleIds}
            onChangeSelectedRuleIds={(nextIds) => changeConditions({ customRuleIds: nextIds })}
            getRulePolarity={(ruleId) => overrides?.resultCardMeta?.[`custom-${ruleId}`]?.polarity ?? ""}
            onChangeRulePolarity={(ruleId, polarity) => {
              const cardId = `custom-${ruleId}`;
              const nextMeta = { ...(overrides?.resultCardMeta ?? {}) };
              const existing = nextMeta[cardId] ?? {};
              if (!polarity) {
                const { polarity: _removed, ...rest } = existing;
                if (!rest.customTitle && !rest.reference && !rest.explanation) {
                  delete nextMeta[cardId];
                } else {
                  nextMeta[cardId] = rest;
                }
              } else {
                nextMeta[cardId] = { ...existing, polarity };
              }
              changeConditions({ resultCardMeta: nextMeta });
            }}
            event={topicId as SunriseEvent}
            date={date}
            placeLabel={chartState.placeLabel ?? city.name}
            fieldGroups={JATAKA_CUSTOM_FIELD_GROUPS}
            chartOptions={CUSTOM_CHART_OPTIONS}
            previewNote="Tests this custom rule across D1-D60 and T1-T60 charts for the selected birth chart and Transit date."
            onSave={(updated) => {
              const prevIds = new Set(visibleProfileRules.map((r) => r.id));
              const addedIds = updated.filter((r) => !prevIds.has(r.id)).map((r) => r.id);
              const merged = mergeAnalyzerRulesForProfile(
                customRules,
                updated,
                topicId,
                activeProfileId,
              );
              updateCustomRules(merged);
              if (overrides.customRuleIds !== undefined && addedIds.length > 0) {
                changeConditions({ customRuleIds: Array.from(new Set([...overrides.customRuleIds, ...addedIds])) });
              }
            }}
            onPreview={async (rule) => {
              if (!chartState.chart) return { status: null, groups: [] };
              return previewJatakaCustomRule(rule, chartState.chart, transitChart, targetDateObj);
            }}
          />
        );
      })()}
    </>
  );

  return (
    <div className="jataka-analyzer-page">
      <div className="jataka-analyzer-shell">
        {/* Header Bar: Title + Topic Dropdown + Profile Dropdown + Settings Gear */}
        <header className="ja-card ja-header">
          <div className="ja-title-group">
            <div className="ja-title-icon" aria-hidden="true">
              <ListChecks size={20} />
            </div>
            <div>
              <h1>Jataka Analyzer</h1>
              <p>Analyze a horoscope against classical conditions.</p>
            </div>
          </div>

          <div className="ja-header-controls">
            <label className="ja-field ja-header-select">
              <span>Topic</span>
              <select
                value={topicId}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === "manage-topics") topicManager.current?.showModal();
                  else selectTopic(value);
                }}
              >
                {topics.map(({ id, label }) => (
                  <option key={id} value={id}>{label}</option>
                ))}
                <option value="manage-topics">+ Manage</option>
              </select>
            </label>

            <label className="ja-field ja-header-select">
              <span>Profile</span>
              <select
                value={activeProfileId}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === "manage-profiles") profileManager.current?.showModal();
                  else selectProfile(value);
                }}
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
                      {ungrouped.map(({ id, label }) => (
                        <option key={id} value={id}>{label}</option>
                      ))}
                      {Array.from(groups.entries()).map(([sub, items]) => (
                        <optgroup key={sub} label={sub}>
                          {items.map(({ id, label }) => (
                            <option key={id} value={id}>{label}</option>
                          ))}
                        </optgroup>
                      ))}
                    </>
                  );
                })()}
                <option value="manage-profiles">+ Manage</option>
              </select>
            </label>

            <button
              className="ja-gear-btn"
              type="button"
              disabled={syncingProfiles}
              title="Sync GitHub & Preset Profiles"
              aria-label="Sync GitHub and Preset Profiles"
              onClick={async () => {
                setSyncingProfiles(true);
                setSyncStatusMsg("");
                try {
                  const { updatedCount } = await syncAllGithubProfiles();
                  setSyncStatusMsg(updatedCount > 0 ? `✓ Synced ${updatedCount} profile(s)` : "✓ Profiles are up to date");
                  setTimeout(() => setSyncStatusMsg(""), 3000);
                } catch {
                  setSyncStatusMsg("Sync failed");
                  setTimeout(() => setSyncStatusMsg(""), 3000);
                } finally {
                  setSyncingProfiles(false);
                }
              }}
            >
              <RefreshCw size={16} className={syncingProfiles ? "ja-spin" : undefined} aria-hidden="true" />
            </button>

            <button
              className="ja-gear-btn"
              type="button"
              aria-label="Compare all saved profiles"
              title="Batch Compare Profiles"
              aria-haspopup="dialog"
              onClick={() => {
                setBatchOpen(true);
                batchDialog.current?.showModal();
              }}
            >
              <Users size={18} aria-hidden="true" />
            </button>

            <button
              className="ja-gear-btn"
              type="button"
              aria-label="Print analysis report"
              title="Print / Save PDF"
              onClick={() => window.print()}
            >
              <Printer size={18} aria-hidden="true" />
            </button>

            <button
              className="ja-gear-btn"
              type="button"
              aria-label="Analyzer conditions"
              title="Configure conditions"
              aria-haspopup="dialog"
              onClick={openSettingsDialog}
            >
              <Settings size={20} aria-hidden="true" />
            </button>

            {onOpenRuleStudio && (
              <button
                className="ja-gear-btn"
                type="button"
                aria-label="Open Custom Rules Studio"
                title="Custom Rules Studio"
                onClick={onOpenRuleStudio}
              >
                <Code2 size={19} aria-hidden="true" />
              </button>
            )}

            <button
              className="ja-gear-btn"
              type="button"
              aria-label="How to use Jataka Analyzer"
              title="Student Help Guide"
              aria-haspopup="dialog"
              onClick={() => helpDialog.current?.showModal()}
            >
              <HelpCircle size={20} aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Horoscope Input Bar */}
        <section className={`ja-card ja-input-card${birthBarCompact && chartState.chart ? " ja-input-compact" : ""}`}>
          {!(birthBarCompact && chartState.chart) && (
            <div className="ja-input-row">
              {birthProfiles.length > 0 && (
                <div className="ja-field">
                  <label htmlFor="ja-birth-profile">Horoscope</label>
                  <select
                    id="ja-birth-profile"
                    value={selectedBirthProfileId}
                    onChange={(e) => handleSelectBirthProfile(e.target.value)}
                  >
                    <option value="">Custom Entry</option>
                    {birthProfiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.date})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="ja-field">
                <label htmlFor="ja-date">Birth Date</label>
                <input
                  id="ja-date"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setSelectedBirthProfileId("");
                    setDate(e.target.value);
                  }}
                />
              </div>

              <div className="ja-field">
                <label htmlFor="ja-time">Time</label>
                <input
                  id="ja-time"
                  type="time"
                  value={time}
                  onChange={(e) => {
                    setSelectedBirthProfileId("");
                    setTime(e.target.value);
                  }}
                />
              </div>

              <div className="ja-field">
                <label htmlFor="ja-city">Place</label>
                <select
                  id="ja-city"
                  value={cityKey}
                  onChange={(e) => {
                    setSelectedBirthProfileId("");
                    setCityKey(e.target.value);
                  }}
                >
                  {cities.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ja-field">
                <label htmlFor="ja-target-date">Transit / Dasha Date</label>
                <input
                  id="ja-target-date"
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
              </div>
            </div>
          )}

          {chartState.chart && (
            <>
              {!birthBarCompact && (
                <div className="ja-birth-meta-line">
                  <span><strong>Profile:</strong> {selectedBirthProfile?.name || "Custom Entry"}</span>
                  <span><strong>DOB:</strong> {displayBirthDate(date)}</span>
                  <span><strong>Time:</strong> {time}</span>
                  <span><strong>Place:</strong> {chartState.placeLabel}</span>
                  <span><strong>Lat / Lon:</strong> {chartState.latitude.toFixed(4)}, {chartState.longitude.toFixed(4)}</span>
                  <span><strong>Timezone:</strong> UTC{chartState.tzOffsetHours >= 0 ? `+${chartState.tzOffsetHours}` : chartState.tzOffsetHours}</span>
                  <span><strong>Analysis Date:</strong> {targetDate}</span>
                </div>
              )}
              <div className="ja-summary-strip">
                {birthBarCompact && (
                  <span className="ja-summary-pill ja-summary-profile">
                    <strong>{selectedBirthProfile?.name || "Custom Entry"}</strong> ({displayBirthDate(date)})
                  </span>
                )}
                <span className="ja-summary-pill">
                  <strong>Lagna:</strong> {formatRashiName(chartState.chart.ascendant.rasiIndex, settings.rashiNaming)}
                </span>
                <span className="ja-summary-pill">
                  <strong>Moon Rashi:</strong> {formatRashiName(chartState.chart.moonPosition.rasiIndex, settings.rashiNaming)}
                </span>
                <span className="ja-summary-pill">
                  <strong>Nakshatra:</strong> {chartState.chart.birthPanchanga.nakshatra.displayName}
                </span>
                <span className="ja-summary-pill">
                  <strong>Tithi:</strong> {chartState.chart.birthPanchanga.tithi.displayName}
                </span>
                {activeDasha && (
                  <span className="ja-summary-pill">
                    <strong>Dasha:</strong> {formatPlanetName(activeDasha.mahadasha, settings.planetNaming)} - {formatPlanetName(activeDasha.antardasha, settings.planetNaming)} - {formatPlanetName(activeDasha.pratyantardasha, settings.planetNaming)}
                  </span>
                )}
                <button
                  type="button"
                  className="ja-birth-toggle-btn"
                  onClick={() => setBirthBarCompact((v) => !v)}
                  title={birthBarCompact ? "Expand birth details form" : "Minimize birth details form"}
                >
                  {birthBarCompact ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronUp size={13} aria-hidden="true" />}
                  {birthBarCompact ? "Edit Birth" : "Compact"}
                </button>
              </div>
            </>
          )}
        </section>

        {chartState.error && (
          <div className="ja-error-banner" role="alert">
            {chartState.error}
          </div>
        )}

        {effectiveChart && (
          <DashaLifeTimeline
            mahadashas={effectiveChart.mahadashas}
            targetDate={targetDate}
            onSelectDate={setTargetDate}
          />
        )}

        {/* Main Workspace: Chart (Left), Pass/Fail Results (Middle/Right), and optional Inline Conditions */}
        <div className={`ja-grid${showInlineConditions ? " ja-grid-split" : ""}`}>
          <div className="ja-col">
            {displayedChart && chartState.chart && (
              <section className="ja-card ja-chart-card">
                <div className="ja-charts-print-row">
                  <div className="ja-chart-wrap">
                    <SouthIndianKundali
                      title={displayedChart.title}
                      divisionLabel={displayedChart.divisionLabel}
                      centerTitle={displayedChart.centerTitle}
                      rasiMap={displayedChart.rasiMap}
                      ascendantRasiIndex={displayedChart.ascendantRasiIndex}
                      showDegrees={displayedChart.showDegrees}
                      dropdownOptions={CHART_DROPDOWN_OPTIONS}
                      selectedDropdownKey={chartSelection}
                      onSelectDropdownOption={(key) => setChartSelection(key === "transit" ? "transit" : Number(key))}
                      gearTitle="Select Divisional or Transit Chart"
                      highlightedRasis={activeHighlights?.rasis ?? null}
                      getPlanetClassName={(name) => (activeHighlights?.planets.has(name) ? "ja-planet-highlighted" : undefined)}
                    />
                  </div>
                  <div className="ja-chart-wrap ja-print-d9-wrap">
                    <SouthIndianKundali
                      title="Navamsha Chart (D9)"
                      divisionLabel="D9"
                      centerTitle="Navamsha"
                      rasiMap={chartState.chart.d9NavamshaMap}
                      ascendantRasiIndex={chartState.chart.ascendant.navamshaRasiIndex}
                      showDegrees={false}
                    />
                  </div>
                </div>
                <div className="ja-presets-bar">
                  <span className="ja-presets-label">Quick Presets:</span>
                  <button
                    type="button"
                    className="ja-chip-btn"
                    style={{ borderColor: "#2563eb", color: "#1d4ed8", fontWeight: 600 }}
                    onClick={() => sutraDialog.current?.showModal()}
                    title="Generate Trividha Parisheelana Sutra (Sthaana • Karaka • Adhipatya)"
                  >
                    Trividha Parisheelana Sutra
                  </button>
                  <button
                    type="button"
                    className={`ja-chip-btn ${whatIfOpen || whatIfActiveCount > 0 ? "ja-chip-active" : ""}`}
                    onClick={() => setWhatIfOpen((prev) => !prev)}
                    title="Temporarily shift Lagna or any Planet to a different Rashi to see real-time PASS/FAIL changes"
                  >
                    🧪 What-If Shifter{whatIfActiveCount > 0 ? ` (${whatIfActiveCount})` : ""}
                  </button>
                  {selectedResultId && (
                    <button
                      type="button"
                      className="ja-chip-btn"
                      onClick={() => setSelectedResultId(null)}
                      title="Clear chart highlight"
                    >
                      ✕ Clear Highlight
                    </button>
                  )}
                </div>
                {whatIfOpen && effectiveChart && (
                  <div className="ja-whatif-panel">
                    <div className="ja-whatif-header">
                      <strong>🧪 What-If Planet Shifter (Teaching Sandbox)</strong>
                      {whatIfActiveCount > 0 && (
                        <button
                          type="button"
                          className="ja-chip-btn"
                          onClick={() => setWhatIfOverrides({})}
                        >
                          ↺ Reset All
                        </button>
                      )}
                    </div>
                    <div className="ja-whatif-grid">
                      {(["Lagna", "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"] as const).map((pName) => {
                        const origRasi =
                          pName === "Lagna"
                            ? chartState.chart!.ascendant.rasiIndex
                            : chartState.chart!.planets.find((p) => p.name === pName)?.rasiIndex ?? 0;
                        const currentVal = whatIfOverrides[pName] ?? origRasi;
                        const isModified = whatIfOverrides[pName] !== undefined && whatIfOverrides[pName] !== origRasi;
                        return (
                          <label key={pName} className={`ja-whatif-item ${isModified ? "is-modified" : ""}`}>
                            <span>{pName === "Lagna" ? "Lagna" : formatPlanetName(pName, settings.planetNaming)}</span>
                            <select
                              value={currentVal}
                              onChange={(e) => {
                                const next = Number(e.target.value);
                                setWhatIfOverrides((prev) => {
                                  const copy = { ...prev };
                                  if (next === origRasi) delete copy[pName];
                                  else copy[pName] = next;
                                  return copy;
                                });
                              }}
                            >
                              {RASHI_NAMES.map((r, idx) => (
                                <option key={r.english} value={idx}>
                                  {formatRashiName(idx, settings.rashiNaming)}
                                </option>
                              ))}
                            </select>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>

          <div className="ja-col">
            <section className="ja-card ja-results-card">
              <div className="ja-section-head">
                <div>
                  <h2>Analysis Results</h2>
                  <p className="ja-sub-meta">{topicLabel} · {profileLabel}</p>
                </div>
                <div className="ja-score-badges">
                  <div className="ja-font-scale-group" role="group" aria-label="Result card text size">
                    <button
                      type="button"
                      className="ja-clear-btn ja-font-btn"
                      disabled={cardFontScale <= 0.8}
                      onClick={() => updateCardFontScale(-0.1)}
                      title="Decrease card text size"
                    >
                      A-
                    </button>
                    <button
                      type="button"
                      className="ja-clear-btn ja-font-btn"
                      disabled={cardFontScale >= 1.6}
                      onClick={() => updateCardFontScale(0.1)}
                      title="Increase card text size"
                    >
                      A+
                    </button>
                  </div>
                  <button
                    type="button"
                    className={`ja-clear-btn${showInlineConditions ? " active" : ""}`}
                    onClick={() => setShowInlineConditions((prev) => !prev)}
                  >
                    {showInlineConditions ? "Hide Inline" : "Inline Conditions"}
                  </button>
                  <div className="ja-header-btn-group" role="group" aria-label="Add section header">
                    <span className="ja-header-group-label">
                      <Plus size={12} aria-hidden="true" />
                      Header
                    </span>
                    {([1, 2, 3, 4] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        className={`ja-heading-btn ja-heading-btn-h${lvl}`}
                        onClick={() => handleAddSectionHeader(lvl)}
                        title={`Add H${lvl} ${lvl <= 2 ? "Header" : "Sub-Header"}`}
                      >
                        H{lvl}
                      </button>
                    ))}
                  </div>
                  {orderedEntries.length > 1 && (
                    <button
                      type="button"
                      className="ja-mode-btn"
                      onClick={() => {
                        setOrganizeDraftOrder(orderedEntries.map((e) => e.id));
                        organizeDialog.current?.showModal();
                      }}
                      title="Open compact list to sort or jump items by row number"
                    >
                      <ListChecks size={13} aria-hidden="true" />
                      <span>Organize</span>
                    </button>
                  )}
                  {analysis && analysis.totalCount > 0 && (
                    <>
                      <button
                        type="button"
                        className={`ja-mode-btn${summaryCopied ? " active" : ""}`}
                        onClick={async () => {
                          const lines = [
                            `${selectedBirthProfile?.name || "Custom Entry"} (${displayBirthDate(date)} ${time}, ${chartState.placeLabel})`,
                            `${topicLabel} · ${profileLabel} — ${analysis.passedCount} Passed, ${analysis.failedCount} Failed (${passRate}%)`,
                            "",
                            ...filteredEntries.map((entry) => {
                              if (entry.kind === "header") {
                                return `\n[${entry.title}]${entry.reference ? ` (${entry.reference})` : ""}`;
                              }
                              const cardMeta = overrides?.resultCardMeta?.[entry.item.id];
                              const displayTitle = cardMeta?.customTitle || entry.item.title;
                              const refNote = cardMeta?.reference ? ` [Ref: ${cardMeta.reference}]` : "";
                              const expNote = cardMeta?.explanation ? ` [Effect: ${cardMeta.explanation}]` : "";
                              return `${entry.item.status === "pass" ? "PASS" : "FAIL"}: ${displayTitle}${entry.item.detail ? ` — ${entry.item.detail}` : ""}${refNote}${expNote}`;
                            }),
                          ];
                          const text = lines.join("\n").trim();
                          try {
                            await navigator.clipboard.writeText(text);
                            setSummaryCopied(true);
                            window.setTimeout(() => setSummaryCopied(false), 2000);
                          } catch {
                            window.prompt("Copy Analysis Summary:", text);
                          }
                        }}
                        title="Copy filtered Pass/Fail results as plain text"
                      >
                        <Copy size={13} aria-hidden="true" />
                        <span>{summaryCopied ? "Copied!" : "Copy Summary"}</span>
                      </button>

                      {effectiveChart && (
                        <>
                          <button
                            type="button"
                            className={`ja-mode-btn${briefCopied ? " active" : ""}`}
                            onClick={async () => {
                              const text = buildClientBriefText({
                                personName: selectedBirthProfile?.name || "Custom Entry",
                                birthDateDisplay: displayBirthDate(date),
                                birthTime: time,
                                placeLabel: chartState.placeLabel || "",
                                topicLabel,
                                profileLabel,
                                targetDate,
                                targetDateObj,
                                chart: effectiveChart,
                                customRules,
                                planetNaming: settings.planetNaming,
                                entries: filteredEntries,
                                overrides,
                                passedCount: analysis.passedCount,
                                failedCount: analysis.failedCount,
                                totalCount: analysis.totalCount,
                              });
                              try {
                                await navigator.clipboard.writeText(text);
                                setBriefCopied(true);
                                window.setTimeout(() => setBriefCopied(false), 2000);
                              } catch {
                                window.prompt("Copy WhatsApp Client Brief:", text);
                              }
                            }}
                            title="Copy WhatsApp-ready client consultation brief"
                          >
                            <MessageSquare size={13} aria-hidden="true" />
                            <span>{briefCopied ? "Brief Copied!" : "Client Brief"}</span>
                          </button>

                          <button
                            type="button"
                            className={`ja-mode-btn${aiCopied ? " active" : ""}`}
                            onClick={async () => {
                              const text = buildAiContextMarkdown({
                                personName: selectedBirthProfile?.name || "Custom Entry",
                                birthDateDisplay: displayBirthDate(date),
                                birthTime: time,
                                placeLabel: chartState.placeLabel || "",
                                topicLabel,
                                profileLabel,
                                targetDate,
                                targetDateObj,
                                chart: effectiveChart,
                                customRules,
                                planetNaming: settings.planetNaming,
                                entries: filteredEntries,
                                overrides,
                                passedCount: analysis.passedCount,
                                failedCount: analysis.failedCount,
                                totalCount: analysis.totalCount,
                              });
                              try {
                                await navigator.clipboard.writeText(text);
                                setAiCopied(true);
                                window.setTimeout(() => setAiCopied(false), 2000);
                              } catch {
                                window.prompt("Copy AI Context (Markdown):", text);
                              }
                            }}
                            title="Copy structured Markdown context for ChatGPT, Claude, or NotebookLM"
                          >
                            <Sparkles size={13} aria-hidden="true" />
                            <span>{aiCopied ? "AI Copied!" : "AI Context"}</span>
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="ja-toolbar">
                <div className="ja-tabs" role="tablist" aria-label="Filter analysis results">
                  {(["all", "pass", "fail"] as const).map((filter) => (
                    <button
                      key={filter}
                      type="button"
                      role="tab"
                      aria-selected={resultFilter === filter}
                      className={`ja-tab-btn${resultFilter === filter ? " active" : ""}`}
                      onClick={() => setResultFilter(filter)}
                    >
                      {filter === "all"
                        ? `All (${analysis?.totalCount ?? 0})`
                        : filter === "pass"
                          ? `Passed (${analysis?.passedCount ?? 0})`
                          : `Failed (${analysis?.failedCount ?? 0})`}
                    </button>
                  ))}
                </div>
                {analysis && (polarityCounts.favourable + polarityCounts.challenging + polarityCounts.neutral > 0) && (
                  <div className="ja-score-badges ja-polarity-summary" role="group" aria-label="Filter by outcome polarity">
                    <button
                      type="button"
                      aria-pressed={resultFilter === "favourable"}
                      className={`ja-score-pill ja-score-pill-btn pass${resultFilter === "favourable" ? " active" : ""}`}
                      onClick={() => setResultFilter((prev) => (prev === "favourable" ? "all" : "favourable"))}
                      title="Filter Favourable / No Affliction (Green)"
                    >
                      <span className="ja-polarity-label">Favourable: </span>
                      {polarityCounts.favourable}
                    </button>
                    <button
                      type="button"
                      aria-pressed={resultFilter === "challenging"}
                      className={`ja-score-pill ja-score-pill-btn fail${resultFilter === "challenging" ? " active" : ""}`}
                      onClick={() => setResultFilter((prev) => (prev === "challenging" ? "all" : "challenging"))}
                      title="Filter Challenging (Red)"
                    >
                      <span className="ja-polarity-label">Challenging: </span>
                      {polarityCounts.challenging}
                    </button>
                    <button
                      type="button"
                      aria-pressed={resultFilter === "neutral"}
                      className={`ja-score-pill ja-score-pill-btn tone-neutral${resultFilter === "neutral" ? " active" : ""}`}
                      onClick={() => setResultFilter((prev) => (prev === "neutral" ? "all" : "neutral"))}
                      title="Filter Neutral / Absent Yoga (Yellow)"
                    >
                      <span className="ja-polarity-label">Neutral: </span>
                      {polarityCounts.neutral}
                    </button>
                    {polarityCounts.unset > 0 && (
                      <button
                        type="button"
                        aria-pressed={resultFilter === "unset"}
                        className={`ja-score-pill ja-score-pill-btn neutral${resultFilter === "unset" ? " active" : ""}`}
                        onClick={() => setResultFilter((prev) => (prev === "unset" ? "all" : "unset"))}
                        title="Filter Unset polarity (Ash)"
                      >
                        <span className="ja-polarity-label">Unset: </span>
                        {polarityCounts.unset}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {!analysis || analysis.totalCount === 0 ? (
                <div className="ja-empty-state">
                  No conditions enabled. Click <strong>Inline Conditions</strong>, <strong>Popup</strong>, or choose a quick preset.
                </div>
              ) : filteredEntries.length === 0 ? (
                <div className="ja-empty-state">
                  No {resultFilter === "pass" ? "passed" : resultFilter === "fail" ? "failed" : resultFilter} conditions found.
                </div>
              ) : (
                <div
                  className="ja-results-list"
                  style={{ "--ja-card-scale": cardFontScale } as React.CSSProperties}
                >
                  {filteredEntries.map((entry) => {
                    if (entry.kind === "header") {
                      return (
                        <div
                          key={entry.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggedResultId(entry.id);
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "move";
                            if (dragOverResultId !== entry.id) setDragOverResultId(entry.id);
                          }}
                          onDragLeave={() => {
                            if (dragOverResultId === entry.id) setDragOverResultId(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            handleDropResultCard(entry.id);
                          }}
                          onDragEnd={() => {
                            setDraggedResultId(null);
                            setDragOverResultId(null);
                          }}
                          title="Drag to position this section header"
                          className={`ja-result-section-header ja-header-h${entry.level}${draggedResultId === entry.id ? " ja-dragging" : ""}${dragOverResultId === entry.id && draggedResultId !== entry.id ? " ja-drag-over" : ""}`}
                        >
                          <div className="ja-section-header-main">
                            <span className="ja-section-header-title">{entry.title}</span>
                            {entry.reference && <span className="ja-section-header-ref">{entry.reference}</span>}
                          </div>
                          <span className="ja-section-header-actions">
                            <button
                              type="button"
                              className="ja-section-icon-btn"
                              title="Edit section header & reference"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEditSectionHeader(entry);
                              }}
                            >
                              <Pencil size={12} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="ja-section-icon-btn ja-section-del-btn"
                              title="Remove section header"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteSectionHeader(entry.id);
                              }}
                            >
                              <X size={13} aria-hidden="true" />
                            </button>
                          </span>
                        </div>
                      );
                    }
                    const item = entry.item;
                    const cardMeta = overrides?.resultCardMeta?.[item.id];
                    const isSelectedCard = selectedResultId === item.id;
                    const dashaTiming = effectiveChart
                      ? getCardDashaTimingText(item.id, customRules, effectiveChart, settings.planetNaming, targetDateObj)
                      : null;
                    return (
                      <div
                        key={item.id}
                        draggable
                        onClick={() => setSelectedResultId((prev) => (prev === item.id ? null : item.id))}
                        onDragStart={(e) => {
                          setDraggedResultId(item.id);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = "move";
                          if (dragOverResultId !== item.id) setDragOverResultId(item.id);
                        }}
                        onDragLeave={() => {
                          if (dragOverResultId === item.id) setDragOverResultId(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleDropResultCard(item.id);
                        }}
                        onDragEnd={() => {
                          setDraggedResultId(null);
                          setDragOverResultId(null);
                        }}
                        title="Click to highlight on chart • Drag to reorder"
                        className={`ja-result-item ${item.status} ${resolveBadgeTone(item.status, cardMeta?.polarity).toneClass}${isSelectedCard ? " ja-result-selected" : ""}${draggedResultId === item.id ? " ja-dragging" : ""}${dragOverResultId === item.id && draggedResultId !== item.id ? " ja-drag-over" : ""}`}
                      >
                        <div className="ja-result-main">
                          <div className="ja-result-title">{cardMeta?.customTitle || item.title}</div>
                          {cardMeta?.customTitle && <div className="ja-result-subtitle">{item.title}</div>}
                          <div className="ja-result-detail">{item.detail}</div>
                          {dashaTiming && <div className="ja-result-dasha">⏱ {dashaTiming}</div>}
                          {cardMeta?.reference && <div className="ja-result-ref">{cardMeta.reference}</div>}
                          {cardMeta?.explanation && <div className="ja-result-explanation">{cardMeta.explanation}</div>}
                        </div>
                        <div className="ja-result-meta">
                          <div className="ja-result-card-actions">
                            <button
                              type="button"
                              className="ja-section-icon-btn"
                              title="Edit condition name & shloka/reference"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEditCardMeta(item.id, item.title);
                              }}
                            >
                              <Pencil size={12} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="ja-section-icon-btn ja-section-del-btn"
                              title="Remove condition"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveResultCard(item.id, cardMeta?.customTitle || item.title);
                              }}
                            >
                              <X size={13} aria-hidden="true" />
                            </button>
                          </div>
                          <span
                            className={`ja-status-badge ${item.status} ${resolveBadgeTone(item.status, cardMeta?.polarity).toneClass}`}
                            title={resolveBadgeTone(item.status, cardMeta?.polarity).tooltip}
                          >
                            {item.status === "pass" ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                            {item.status === "pass" ? "PASS" : "FAIL"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {showInlineConditions && (
            <div className="ja-col ja-inline-col">
              <section className="ja-card">
                <div className="ja-section-head">
                  <div>
                    <h2>Analyzer Conditions</h2>
                    <p className="ja-sub-meta">{topicLabel} · {profileLabel}</p>
                  </div>
                  <div className="ja-score-badges">
                    <button
                      type="button"
                      className="ja-clear-btn"
                      onClick={() => {
                        inlineConditionsRef.current?.querySelectorAll("details[open]").forEach((el) => {
                          (el as HTMLDetailsElement).open = false;
                        });
                      }}
                      title="Collapse all open condition sections"
                    >
                      Collapse All
                    </button>
                    <button
                      type="button"
                      className="ja-clear-all-btn"
                      onClick={clearAllConditions}
                    >
                      Clear All
                    </button>
                    <button
                      type="button"
                      className="ja-clear-btn"
                      onClick={() => setShowInlineConditions(false)}
                    >
                      Close
                    </button>
                  </div>
                </div>
                {conflict && <p className="finder-error" role="alert">{conflict}</p>}
                <div className="ja-conditions-scroll" ref={inlineConditionsRef}>
                  {renderConditionsEditor("inline")}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>

      {/* Topic & Profile Managers (Muhurtha Finder style) */}
      <JatakaAnalyzerHelp dialog={helpDialog} />
      <AnalyzerTopicManager dialog={topicManager} topics={topics} onAdd={addTopic} onUpdate={updateTopics} />
      <FinderProfileManager
        dialog={profileManager}
        event={topicId as SunriseEvent}
        eventLabel={topicLabel}
        profiles={profiles}
        activeProfileId={activeProfileId}
        onSelect={selectProfile}
        onAdd={addProfile}
        onImport={importProfile}
        onUpdate={updateProfiles}
        onDelete={deleteProfile}
        onExportBackup={exportAnalyzerProfileBackup}
        onRestoreBackup={restoreAnalyzerProfileBackup}
        onImportFromUrl={async (url, existingProfileId) => {
          const res = await importJatakaProfileFromUrl(url, topicId, existingProfileId);
          setProfiles(readAnalyzerProfiles(res.topicId));
          setCustomRules(readAnalyzerCustomRules());
          setTopicOverrides((prev) => ({
            ...prev,
            [`${res.topicId}:${res.profileId}`]: readAnalyzerOverrides(res.topicId, res.profileId),
          }));
          if (!existingProfileId) {
            selectProfile(res.profileId);
          }
        }}
        onSyncAll={async () => {
          const { updatedCount } = await syncAllGithubProfiles();
          return updatedCount;
        }}
        copyTargetTopics={topics.filter((t) => t.id !== "preset" && t.id !== topicId)}
        onCopyToTopic={(sourceProfile, targetTopicId) => {
          const sourceConditions = readAnalyzerOverrides(topicId, sourceProfile.id);
          const targetProfiles = readAnalyzerProfiles(targetTopicId);
          const baseLabel = sourceProfile.label.trim() || "Copied Profile";
          const hasSameLabel = targetProfiles.some((p) => p.label.toLowerCase() === baseLabel.toLowerCase());
          const nextLabel = hasSameLabel ? `${baseLabel} (Copy)` : baseLabel;
          const newId = `profile-${Date.now()}`;
          const nextProfile: FinderProfile = {
            id: newId,
            label: nextLabel,
            ...(sourceProfile.author ? { author: sourceProfile.author } : {}),
            ...(sourceProfile.description ? { description: sourceProfile.description } : {}),
          };
          saveAnalyzerOverrides(targetTopicId, sourceConditions, newId);
          writeAnalyzerProfiles(targetTopicId, [...targetProfiles, nextProfile]);
          setTopicOverrides((prev) => ({
            ...prev,
            [`${targetTopicId}:${newId}`]: sourceConditions,
          }));
        }}
      />

      {syncStatusMsg && (
        <div className="ja-toast" role="status" aria-live="polite">
          {syncStatusMsg}
        </div>
      )}

      {/* Shared Profile URL Topic Picker Dialog */}
      <dialog
        ref={sharedImportDialog}
        className="finder-condition-dialog ja-shared-import-dialog"
        aria-labelledby="ja-shared-import-title"
        onCancel={(e) => {
          e.preventDefault();
          if (!importingSharedUrl) closeSharedImportDialog();
        }}
      >
        <form className="ja-shared-import-body" onSubmit={confirmSharedUrlImport}>
          <div className="ja-shared-import-header">
            <Download size={20} aria-hidden="true" />
            <h2 id="ja-shared-import-title">Import Shared Profile</h2>
          </div>
          <p className="ja-shared-import-subtitle">
            Choose which topic you want to save this shared profile into:
          </p>
          {pendingImportUrl && (
            <p className="ja-shared-import-url">{pendingImportUrl}</p>
          )}
          <div className="ja-shared-import-fields">
            <label className="ja-shared-import-field">
              <span>Target Topic</span>
              <select
                value={importTargetTopicId}
                onChange={(e) => {
                  setImportTargetTopicId(e.target.value);
                  setImportSharedError("");
                }}
                disabled={importingSharedUrl}
              >
                {topics
                  .filter((t) => t.id !== "preset")
                  .map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                <option value="__new__">+ Create New Topic...</option>
              </select>
            </label>
            {importTargetTopicId === "__new__" && (
              <label className="ja-shared-import-field">
                <span>New Topic Name</span>
                <input
                  value={importNewTopicName}
                  onChange={(e) => setImportNewTopicName(e.target.value)}
                  maxLength={80}
                  placeholder="e.g. Marriage Yogas, Career..."
                  disabled={importingSharedUrl}
                  required
                />
              </label>
            )}
          </div>
          {importSharedError && <p role="alert" className="finder-error">{importSharedError}</p>}
          <div className="ja-shared-import-actions">
            <button
              type="button"
              className="ja-shared-import-btn-secondary"
              onClick={closeSharedImportDialog}
              disabled={importingSharedUrl}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ja-shared-import-btn-primary"
              disabled={importingSharedUrl}
            >
              {importingSharedUrl ? "Importing..." : "Import Profile"}
            </button>
          </div>
        </form>
      </dialog>

      {/* Conditions Dialog (opened by Settings Gear icon) */}
      <dialog
        ref={settingsDialog}
        className="finder-condition-dialog ja-conditions-dialog"
        aria-labelledby="ja-conditions-title"
        onCancel={cancelSettingsDialog}
      >
        <div className="finder-condition-content" ref={dialogConditionsRef}>
          <h2 id="ja-conditions-title">Analyzer Conditions</h2>
          <p>{topicLabel} · <strong>{profileLabel}</strong></p>
          <p>Select conditions to test on this horoscope. Turn off any filter to skip it.</p>
          {conflict && <p className="finder-error" role="alert">{conflict}</p>}
          {renderConditionsEditor("dialog")}
        </div>
        <div className="finder-condition-footer">
          <button
            type="button"
            className="ja-clear-btn"
            onClick={() => {
              dialogConditionsRef.current?.querySelectorAll("details[open]").forEach((el) => {
                (el as HTMLDetailsElement).open = false;
              });
            }}
          >
            Collapse All
          </button>
          <button type="button" className="ja-clear-all-btn" onClick={clearAllConditions}>
            Clear All
          </button>
          <button type="button" className="finder-cancel-btn" onClick={cancelSettingsDialog}>
            Cancel
          </button>
          <button type="button" className="finder-done-btn" onClick={() => settingsDialog.current?.close()}>
            Done
          </button>
        </div>
      </dialog>

      {/* Header / Card Name & Reference Editor Dialog */}
      <dialog
        ref={metaDialog}
        className="finder-condition-dialog ja-meta-dialog"
        aria-labelledby="ja-meta-title"
        onCancel={() => {
          metaDialog.current?.close();
          setMetaEditor(null);
        }}
      >
        {metaEditor && (
          <form onSubmit={handleSaveMetaEditor} className="ja-meta-form">
            <div className="finder-condition-content">
              <h2 id="ja-meta-title">
                {metaEditor.kind === "new-header"
                  ? `Add H${metaEditor.level} Header`
                  : metaEditor.kind === "edit-header"
                    ? `Edit H${metaEditor.level} Header`
                    : "Edit Condition Name & Reference"}
              </h2>
              {metaEditor.kind === "edit-card" && (
                <p className="ja-sutra-subtitle">Original Rule: <strong>{metaEditor.originalTitle}</strong></p>
              )}
              <div className="ja-meta-fields">
                <label className="ja-field">
                  <span>{metaEditor.kind === "edit-card" ? "Custom Display Name (optional)" : "Header Title"}</span>
                  <input
                    type="text"
                    required={metaEditor.kind !== "edit-card"}
                    maxLength={100}
                    autoFocus
                    placeholder={metaEditor.kind === "edit-card" ? "e.g. Hamsa Yoga / Harsha Yoga" : "e.g. Raja Yogas"}
                    value={metaEditor.kind === "edit-card" ? metaEditor.customTitle : metaEditor.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMetaEditor((prev) =>
                        !prev
                          ? prev
                          : prev.kind === "edit-card"
                            ? { ...prev, customTitle: val }
                            : { ...prev, title: val },
                      );
                    }}
                  />
                </label>
                <label className="ja-field">
                  <span>Classical Reference / Shloka (optional)</span>
                  <textarea
                    rows={2}
                    maxLength={240}
                    placeholder="e.g. Phaladeepika Ch. 6, Sl. 1 — కేంద్రే స్వర్క్షోచ్చగే జీవే..."
                    value={metaEditor.reference}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMetaEditor((prev) => (prev ? { ...prev, reference: val } : prev));
                    }}
                  />
                </label>
                {metaEditor.kind === "edit-card" && (
                  <>
                    <label className="ja-field">
                      <span>Effect / Explanation in Horoscope (Phala) (optional)</span>
                      <textarea
                        rows={3}
                        maxLength={500}
                        placeholder="e.g. Grants strong intellect, wisdom, respect in society, and steady rise in status."
                        value={metaEditor.explanation}
                        onChange={(e) => {
                          const val = e.target.value;
                          setMetaEditor((prev) =>
                            prev && prev.kind === "edit-card" ? { ...prev, explanation: val } : prev,
                          );
                        }}
                      />
                    </label>
                    <label className="ja-field">
                      <span>Rule Polarity / Outcome Color (optional)</span>
                      <select
                        value={metaEditor.polarity}
                        onChange={(e) => {
                          const val = e.target.value as ResultCardPolarity | "";
                          setMetaEditor((prev) =>
                            prev && prev.kind === "edit-card" ? { ...prev, polarity: val } : prev,
                          );
                        }}
                      >
                        <option value="">Not set (Ash background)</option>
                        <option value="favourable">Favourable — PASS: Green, FAIL: Yellow</option>
                        <option value="challenging">Challenging — PASS: Red, FAIL: Green (No Affliction)</option>
                        <option value="neutral">Neutral (Contextual) — PASS / FAIL: Yellow</option>
                      </select>
                    </label>
                  </>
                )}
              </div>
            </div>
            <div className="finder-condition-footer">
              <button
                type="button"
                className="finder-cancel-btn"
                onClick={() => {
                  metaDialog.current?.close();
                  setMetaEditor(null);
                }}
              >
                Cancel
              </button>
              <button type="submit" className="finder-done-btn">
                Save
              </button>
            </div>
          </form>
        )}
      </dialog>

      {/* Organize Results Order Dialog */}
      <dialog
        ref={organizeDialog}
        className="finder-condition-dialog ja-organize-dialog"
        aria-labelledby="ja-organize-title"
      >
        <div className="finder-condition-content">
          <h2 id="ja-organize-title">Organize Conditions &amp; Headers</h2>
          <p className="ja-sutra-subtitle">
            Drag any row to reorder, or type a new row number (e.g. <code>3</code>) and press <strong>Enter</strong> to jump immediately.
          </p>
          <div className="ja-organize-list">
            {organizeDraftOrder.map((entryId, idx) => {
              const entry = orderedEntries.find((e) => e.id === entryId);
              if (!entry) return null;
              const isHeader = entry.kind === "header";
              const commitRowJump = (rawVal: string) => {
                const parsed = Number(rawVal);
                if (!Number.isFinite(parsed)) return;
                const clamped = Math.max(1, Math.min(organizeDraftOrder.length, Math.round(parsed)));
                if (clamped - 1 === idx) return;
                setOrganizeDraftOrder((prev) => {
                  const next = [...prev];
                  const [moved] = next.splice(idx, 1);
                  next.splice(clamped - 1, 0, moved);
                  return next;
                });
              };
              return (
                <div
                  key={`${entryId}-${idx}`}
                  draggable
                  onDragStart={(e) => {
                    setDraggedOrgId(entryId);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverOrgId !== entryId) setDragOverOrgId(entryId);
                  }}
                  onDragLeave={() => {
                    if (dragOverOrgId === entryId) setDragOverOrgId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggedOrgId && draggedOrgId !== entryId) {
                      setOrganizeDraftOrder((prev) => {
                        const from = prev.indexOf(draggedOrgId);
                        const to = prev.indexOf(entryId);
                        if (from === -1 || to === -1) return prev;
                        const next = [...prev];
                        const [moved] = next.splice(from, 1);
                        next.splice(to, 0, moved);
                        return next;
                      });
                    }
                    setDraggedOrgId(null);
                    setDragOverOrgId(null);
                  }}
                  onDragEnd={() => {
                    setDraggedOrgId(null);
                    setDragOverOrgId(null);
                  }}
                  className={`ja-organize-row${isHeader ? ` is-header ja-org-h${entry.level}` : ""}${draggedOrgId === entryId ? " ja-dragging" : ""}${dragOverOrgId === entryId && draggedOrgId !== entryId ? " ja-drag-over" : ""}`}
                >
                  <input
                    type="number"
                    className="ja-organize-pos-input"
                    min={1}
                    max={organizeDraftOrder.length}
                    defaultValue={idx + 1}
                    title="Type target row # and press Enter"
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitRowJump((e.target as HTMLInputElement).value);
                      }
                    }}
                    onBlur={(e) => commitRowJump(e.target.value)}
                  />
                  {isHeader ? (
                    <span className="ja-org-badge-header">H{entry.level}</span>
                  ) : (
                    <span className={`ja-org-badge-status ${entry.item.status}`}>
                      {entry.item.status === "pass" ? "PASS" : "FAIL"}
                    </span>
                  )}
                  <span className="ja-organize-title">
                    {isHeader ? entry.title : entry.item.title}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="finder-condition-footer">
          <button type="button" className="finder-cancel-btn" onClick={() => organizeDialog.current?.close()}>
            Cancel
          </button>
          <button
            type="button"
            className="finder-done-btn"
            onClick={() => {
              changeConditions({ resultOrder: organizeDraftOrder });
              organizeDialog.current?.close();
            }}
          >
            Save Order
          </button>
        </div>
      </dialog>

      {/* Batch Compare Dialog */}
      <dialog
        ref={sutraDialog}
        className="finder-condition-dialog ja-sutra-dialog"
        aria-labelledby="ja-sutra-title"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const generated = generate3PillarSutra({
              subjectName: sutraSubject,
              house: sutraHouse,
              karaka: sutraKaraka,
              topicId,
              profileId: activeProfileId,
              maitriMode: sutraMaitri,
              includeCombust: false,
              includePositiveStrength: sutraPositive,
              includeBhavatBhavamVarga: sutraBhavatVarga,
              includeDashaGochara: sutraDashaGochara,
            });
            const nextRules = [...customRules, ...generated.rules];
            updateCustomRules(nextRules);
            const existingRuleIds = sutraAppend
              ? (overrides.customRuleIds ??
                customRules
                  .filter((r) => r.events.length === 0 || r.events.includes(topicId as SunriseEvent))
                  .map((r) => r.id))
              : [];
            const nextRuleIds = Array.from(new Set([...existingRuleIds, ...generated.rules.map((r) => r.id)]));
            const nextHeaders = sutraAppend
              ? [...(overrides.resultHeaders ?? []), ...generated.headers]
              : generated.headers;
            const nextOrder = sutraAppend
              ? Array.from(new Set([...(overrides.resultOrder ?? orderedEntries.map((x) => x.id)), ...generated.order]))
              : generated.order;
            setResultFilter("all");
            changeConditions({
              ...(sutraAppend ? {} : { bhavaRules: {} }),
              customRuleIds: nextRuleIds,
              resultHeaders: nextHeaders,
              resultOrder: nextOrder,
            });
            sutraDialog.current?.close();
          }}
        >
          <div className="finder-condition-content ja-sutra-content">
            <h2 id="ja-sutra-title">Trividha Parisheelana Sutra Generator</h2>
            <p className="ja-sutra-subtitle">
              Generates <strong>Sthaana Balam</strong>, <strong>Karaka Balam</strong>, and <strong>Adhipatya Balam</strong> conditions with section headers for this profile.
            </p>
            <div className="ja-sutra-presets">
              {SUTRA_PRESET_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.subject}
                  type="button"
                  className={`ja-chip-btn${sutraSubject === tpl.subject && sutraHouse === tpl.house ? " active" : ""}`}
                  onClick={() => {
                    setSutraSubject(tpl.subject);
                    setSutraHouse(tpl.house);
                    setSutraKaraka(tpl.karaka);
                  }}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
            <div className="ja-sutra-grid">
              <label className="ja-sutra-field">
                <span>Subject / Topic Label</span>
                <input
                  type="text"
                  required
                  maxLength={32}
                  value={sutraSubject}
                  onChange={(e) => setSutraSubject(e.target.value)}
                  placeholder="e.g. Kalatra, Santana, Vidya"
                />
              </label>
              <label className="ja-sutra-field">
                <span>Bhava (House)</span>
                <select value={sutraHouse} onChange={(e) => setSutraHouse(Number(e.target.value))}>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                    <option key={h} value={h}>
                      House {h} (H{h} &amp; L{h})
                    </option>
                  ))}
                </select>
              </label>
              <label className="ja-sutra-field">
                <span>Karaka Planet</span>
                <select value={sutraKaraka} onChange={(e) => setSutraKaraka(e.target.value)}>
                  {["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"].map((p) => (
                    <option key={p} value={p}>
                      {formatPlanetName(p, settings.planetNaming)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="ja-sutra-field">
                <span>Enemy Sign Rule</span>
                <select value={sutraMaitri} onChange={(e) => setSutraMaitri(e.target.value as "panchadha" | "natural")}>
                  <option value="panchadha">Panchadha Maitri (E &amp; GE)</option>
                  <option value="natural">Naisargika (Natural Enemy)</option>
                </select>
              </label>
            </div>
            <div className="ja-sutra-options">
              <label className="ja-sutra-checkbox">
                <input
                  type="checkbox"
                  checked={sutraPositive}
                  onChange={(e) => setSutraPositive(e.target.checked)}
                />
                <span>Include Positive Strength (Kendra/Trikona, Exalted/Own/Friend, Benefic)</span>
              </label>
              <label className="ja-sutra-checkbox">
                <input
                  type="checkbox"
                  checked={sutraBhavatVarga}
                  onChange={(e) => setSutraBhavatVarga(e.target.checked)}
                />
                <span>Include Bhavat Bhavam &amp; Divisional Chart (D9/D7/D10)</span>
              </label>
              <label className="ja-sutra-checkbox">
                <input
                  type="checkbox"
                  checked={sutraDashaGochara}
                  onChange={(e) => setSutraDashaGochara(e.target.checked)}
                />
                <span>Include Dasha &amp; Gochara Timing (MD/AD &amp; Transit Guru/Shani)</span>
              </label>
              <label className="ja-sutra-checkbox">
                <input
                  type="checkbox"
                  checked={sutraAppend}
                  onChange={(e) => setSutraAppend(e.target.checked)}
                />
                <span>Append to existing conditions in this profile</span>
              </label>
            </div>
          </div>
          <div className="finder-condition-footer">
            <button type="button" className="finder-cancel-btn" onClick={() => sutraDialog.current?.close()}>
              Cancel
            </button>
            <button type="submit" className="finder-done-btn">
              Generate Trividha Parisheelana Sutra
            </button>
          </div>
        </form>
      </dialog>

      <dialog
        ref={batchDialog}
        className="finder-condition-dialog ja-conditions-dialog ja-batch-dialog"
        aria-labelledby="ja-batch-title"
        onClose={() => setBatchOpen(false)}
      >
        <div className="finder-condition-content">
          {(() => {
            const vargaMeta = BATCH_VARGA_OPTIONS.find((v) => v.varga === batchVarga) ?? BATCH_VARGA_OPTIONS[0];
            const focusPlanetLabel = formatPlanetName(batchFilterPlanet, settings.planetNaming);
            const validRates = filteredBatchResults.filter((r) => r.passRate >= 0).map((r) => r.passRate);
            const avgRate = validRates.length > 0 ? Math.round(validRates.reduce((a, b) => a + b, 0) / validRates.length) : 0;

            function downloadBatchCsv() {
              const csv = exportVargaBatchCsv({
                rows: filteredBatchResults.map((r) => ({
                  name: r.profile.name,
                  date: r.profile.date,
                  lagna: r.lagna,
                  moonRashi: r.moonRashi,
                  vargaLagna: r.vargaLagna,
                  focusSummary: r.focusSummary,
                  vargottama: r.vargottama,
                  passedCount: r.passedCount,
                  totalCount: r.totalCount,
                  passRate: r.passRate,
                })),
                vargaLabel: vargaMeta.label,
                focusPlanetLabel,
              });
              const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `batch-cross-research-${vargaMeta.label}.csv`;
              a.click();
              URL.revokeObjectURL(url);
            }

            return (
              <>
                <div className="ja-batch-header-row">
                  <div>
                    <h2 id="ja-batch-title">Batch Divisional Cross-Research</h2>
                    <p>
                      {topicLabel} · <strong>{profileLabel}</strong> · Date: {targetDate}
                    </p>
                  </div>
                  {filteredBatchResults.length > 0 && (
                    <button type="button" className="ja-clear-btn" onClick={downloadBatchCsv}>
                      Export CSV
                    </button>
                  )}
                </div>

                {birthProfiles.length > 0 && (
                  <div className="ja-batch-controls">
                    <label>
                      Divisional Chart (Varga)
                      <select value={batchVarga} onChange={(e) => setBatchVarga(Number(e.target.value))}>
                        {BATCH_VARGA_OPTIONS.map((v) => (
                          <option key={v.varga} value={v.varga}>
                            {v.label} — {v.name} ({v.significance})
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Focus Planet
                      <select
                        value={batchFilterPlanet}
                        onChange={(e) => setBatchFilterPlanet(e.target.value as VargaFilterPlanet)}
                      >
                        {VARGA_FILTER_PLANETS.map((p) => (
                          <option key={p} value={p}>
                            {formatPlanetName(p, settings.planetNaming)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Cross-Filter in {vargaMeta.label}
                      <select
                        value={batchFilterCondition}
                        onChange={(e) => setBatchFilterCondition(e.target.value as VargaFilterCondition)}
                      >
                        {VARGA_FILTER_CONDITIONS.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}

                {birthProfiles.length === 0 ? (
                  <div className="ja-empty-state">
                    No saved horoscope profiles found. Add profiles in the Profiles page first.
                  </div>
                ) : (
                  <>
                    <div className="ja-batch-summary">
                      <span>
                        Showing <strong>{filteredBatchResults.length}</strong> of {batchResults.length} profiles
                      </span>
                      <span>
                        Chart: <strong>{vargaMeta.label} ({vargaMeta.name})</strong> — {vargaMeta.significance}
                      </span>
                      <span>
                        Avg Rule Score: <strong>{avgRate}%</strong>
                      </span>
                    </div>
                    {filteredBatchResults.length === 0 ? (
                      <div className="ja-empty-state">
                        No saved profiles match {focusPlanetLabel} with the selected {vargaMeta.label} filter.
                      </div>
                    ) : (
                      <div className="ja-batch-table-wrap">
                        <table className="ja-batch-table">
                          <thead>
                            <tr>
                              <th>Profile</th>
                              <th>D1 Lagna</th>
                              <th>D1 Moon</th>
                              <th>{vargaMeta.label} Lagna</th>
                              <th>{focusPlanetLabel} ({vargaMeta.label})</th>
                              <th>Vargottama</th>
                              <th>Passed</th>
                              <th>Score</th>
                              <th>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredBatchResults.map(({
                              profile,
                              lagna,
                              moonRashi,
                              vargaLagna,
                              focusSummary,
                              vargottama,
                              passedCount,
                              totalCount,
                              passRate: rate,
                            }) => (
                              <tr key={profile.id}>
                                <td>
                                  <strong>{profile.name}</strong>
                                  <div className="ja-batch-sub">{profile.date}</div>
                                </td>
                                <td>{lagna}</td>
                                <td>{moonRashi}</td>
                                <td><strong>{vargaLagna}</strong></td>
                                <td>{focusSummary}</td>
                                <td><span className="ja-batch-sub">{vargottama}</span></td>
                                <td>{rate < 0 ? "Error" : `${passedCount} / ${totalCount}`}</td>
                                <td>
                                  <span className={`ja-score-pill ${rate >= 70 ? "pass" : rate >= 40 ? "neutral" : "fail"}`}>
                                    {rate < 0 ? "-" : `${rate}%`}
                                  </span>
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    className="ja-clear-btn"
                                    onClick={() => {
                                      handleSelectBirthProfile(profile.id);
                                      batchDialog.current?.close();
                                    }}
                                  >
                                    Load
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                )}
              </>
            );
          })()}
        </div>
        <div className="finder-condition-footer">
          <button type="button" className="finder-done-btn" onClick={() => batchDialog.current?.close()}>
            Done
          </button>
        </div>
      </dialog>
    </div>
  );
}
