import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { Code2, Download, Save, Search, Settings, SlidersHorizontal, Sparkles } from "lucide-react";
import { importMuhurthaProfileFromUrl, syncAllMuhurthaProfiles } from "../lib/remotePresets";
import { getAllCities, type City } from "../engine/cities";
import { emptyBalaPerson, NAKSHATRAS, PADAS, type BalaPerson } from "../lib/bala";
import { bhavaRuleConflict, RASHI_NAMES } from "../lib/sunriseBhavaRules";
import { readCustomRules, writeCustomRules, type FinderCustomRule } from "../lib/sunriseCustomRules";
import {
  finderEventIncludesSecondPerson, getFinderEventLabel, groupMatchingTimes, readVisibleFinderEvents, writeFinderEvents,
  type FinderEvent, type SunriseEvent
} from "../lib/sunriseEventRules";
import {
  getFinderConditionGroups, readActiveProfileId, readDefaultFinderOverrides, readEventProfiles,
  removeFinderProfileOverrides, resolveFinderConditions, resolveProfileEvent, revertConditionDiffItem, saveFinderOverrides, summarizeConditionDiff, writeActiveProfileId,
  writeEventProfiles, type ConditionDiffItem, type FinderConditionKey, type FinderConditionOverrides, type FinderConditions, type FinderProfile,
} from "../lib/sunriseFinderConditions";
import { readAppSettings } from "../lib/settings";
import {
  addCustomFinderEvent, exportFinderDates, getFinderDefaultDates, getFinderEndDate, groupFinderDatesByMasa, withFinderDateMasa,
  type FinderReport
} from "../lib/sunriseSavedSearches";
import { applyBalaToSunriseResults, type SunriseResult } from "../lib/sunriseMuhurtha";
import FinderBhavaSettings from "./FinderBhavaSettings";
import FinderConditionGroups from "./FinderConditionGroups";
import FinderCustomRuleSettings from "./FinderCustomRuleSettings";
import FinderEventManager from "./FinderEventManager";
import FinderMasaDialog from "./FinderMasaDialog";
import FinderProfileManager from "./FinderProfileManager";
import SavedFinderSearchesDialog from "./SavedFinderSearchesDialog";
import "../styles/sunriseMuhurtha.css";

const displayDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "UTC" });
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const weekdayFormatter = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" });

function formatResultDate(dateKey: string): string {
  const date = new Date(dateKey);
  if (Number.isNaN(date.getTime())) return dateKey;
  const day = date.getUTCDate();
  const month = SHORT_MONTHS[date.getUTCMonth()] ?? "";
  const year = date.getUTCFullYear();
  const weekday = weekdayFormatter.format(date);
  return `${day}-${month}-${year} ${weekday}`;
}
const SunriseChartPreview = lazy(() => import("./SunriseChartPreview"));

function BirthFields({ person, prefix = "", onChange }: {
  person: BalaPerson; prefix?: string; onChange: (person: BalaPerson) => void;
}) {
  return <>
    <label>
      {prefix}Birth Nakshatra
      <select value={person.nakshatra}
        onChange={(event) => onChange({ ...person, nakshatra: event.target.value })}>
        <option value="">Select a Nakshatra</option>
        {NAKSHATRAS.map((name) => <option key={name} value={name}>{name}</option>)}
      </select>
    </label>
    <label>
      {prefix}Pada
      <select value={person.pada}
        onChange={(event) => onChange({ ...person, pada: Number(event.target.value) || "" })}>
        <option value="">Select</option>
        {PADAS.map((pada) => <option key={pada} value={pada}>{pada}</option>)}
      </select>
    </label>
    <label>
      {prefix}Janma Lagna
      <select value={person.lagna ?? ""}
        onChange={(event) => onChange({ ...person, lagna: event.target.value === "" ? "" : Number(event.target.value) })}>
        <option value="">Select Lagna</option>
        {RASHI_NAMES.map(({ index, name }) => <option key={index} value={index - 1}>{name}</option>)}
      </select>
    </label>
  </>;
}

type BlockingSummary = { label: string; days: number; slots: number };

function getBlockingConditionSummaries(dates: FinderReport["dates"]): BlockingSummary[] {
  const counts = new Map<string, { days: number; slots: number }>();
  function add(label: string, unit: "days" | "slots") {
    const count = counts.get(label) ?? { days: 0, slots: 0 };
    count[unit] += 1;
    counts.set(label, count);
  }
  for (const { checks, candidates } of dates) {
    for (const { label, enabled, passed } of checks) {
      if (enabled && !passed) add(label, "days");
    }
    for (const { issues } of candidates) {
      for (const label of new Set(issues.map((issue) => issue.split(":")[0]))) add(label, "slots");
    }
  }
  return [...counts]
    .sort(([, a], [, b]) => b.days - a.days || b.slots - a.slots)
    .map(([label, { days, slots }]) => ({ label, days, slots }));
}

function RejectionDetails({ dates }: { dates: FinderReport["dates"] }) {
  const summaries = getBlockingConditionSummaries(dates);
  if (!summaries.length) return null;
  return <details className="finder-condition-group">
    <summary>Why dates or times did not match</summary>
    <p>Several rules can reject the same date or time. Time rules are checked only after the sunrise checks pass.</p>
    <ul>{summaries.map(({ label, days, slots }) => (
      <li key={label}>{label} · {days ? `${days} ${days === 1 ? "date" : "dates"}` : `${slots} ${slots === 1 ? "time slot" : "time slots"}`}</li>
    ))}</ul>
  </details>;
}

export interface AppliedBalaInfo {
  person: BalaPerson;
  secondPerson?: BalaPerson;
  includeSecondPerson: boolean;
}

export default function SunriseMuhurthaFinder({
  embedded = false,
  onOpenRuleStudio,
}: {
  embedded?: boolean;
  onOpenRuleStudio?: () => void;
}) {
  const [cities, setCities] = useState(getAllCities);
  const [placeKey, setPlaceKey] = useState("bengaluru");
  const [initialDates] = useState(getFinderDefaultDates);
  const [from, setFrom] = useState(initialDates.from);
  const [to, setTo] = useState(initialDates.to);
  const [fromTime, setFromTime] = useState("06:00");
  const [toTime, setToTime] = useState("12:30");
  const [events, setEvents] = useState(readVisibleFinderEvents);
  const [eventType, setEventType] = useState<SunriseEvent>(() => {
    try {
      const saved = localStorage.getItem("ejataka-muhurtha-active-event");
      if (saved && events.some((ev) => ev.id === saved)) return saved as SunriseEvent;
    } catch { /* ignore storage errors */ }
    return (events.find(({ id }) => id === "preset")?.id ?? events.find(({ id }) => id === "general")?.id ?? events[0].id) as SunriseEvent;
  });
  const [profiles, setProfiles] = useState<FinderProfile[]>(() => readEventProfiles(eventType));
  const [activeProfileId, setActiveProfileId] = useState<string>(() => readActiveProfileId(eventType));
  const sharedImportDialog = useRef<HTMLDialogElement>(null);
  const [pendingImportUrl, setPendingImportUrl] = useState<string | null>(null);
  const [importTargetEventId, setImportTargetEventId] = useState<string>("general");
  const [importingSharedUrl, setImportingSharedUrl] = useState(false);
  const [importSharedError, setImportSharedError] = useState("");
  const [syncStatusMsg, setSyncStatusMsg] = useState("");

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
    setImportSharedError("");
    clearSharedUrlParam();
  }

  async function confirmSharedUrlImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pendingImportUrl || importingSharedUrl) return;
    setImportingSharedUrl(true);
    setImportSharedError("");
    try {
      const res = await importMuhurthaProfileFromUrl(pendingImportUrl, importTargetEventId);
      try { localStorage.setItem("ejataka-muhurtha-active-event", res.eventId); } catch {}
      writeActiveProfileId(res.eventId, res.profileId);
      setEventType(res.eventId);
      setProfiles(readEventProfiles(res.eventId));
      setActiveProfileId(res.profileId);
      setEventOverrides((current) => ({
        ...current,
        [`${res.eventId}:${res.profileId}`]: readDefaultFinderOverrides(res.eventId, res.profileId),
      }));
      const targetLabel = getFinderEventLabel(events, res.eventId);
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
    const nonPresetEvents = readVisibleFinderEvents().filter((ev) => ev.id !== "preset");
    setPendingImportUrl(sharedUrl);
    setImportTargetEventId(nonPresetEvents.find((ev) => ev.id === "general")?.id ?? nonPresetEvents[0]?.id ?? "general");
    setImportSharedError("");
    sharedImportDialog.current?.showModal();
  }, []);
  const [conditionSearchQuery, setConditionSearchQuery] = useState("");
  const [conditionActiveOnly, setConditionActiveOnly] = useState(false);
  const [dialogSnapshot, setDialogSnapshot] = useState<{
    overrides: FinderConditionOverrides;
    customRules: FinderCustomRule[];
  }>();
  const [person, setPerson] = useState<BalaPerson>(emptyBalaPerson);
  const [secondPerson, setSecondPerson] = useState<BalaPerson>(emptyBalaPerson);
  const [report, setReport] = useState<FinderReport>();
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const settingsDialog = useRef<HTMLDialogElement>(null);
  const tempConditionsDialog = useRef<HTMLDialogElement>(null);
  const eventManager = useRef<HTMLDialogElement>(null);
  const profileManager = useRef<HTMLDialogElement>(null);
  const savedDialog = useRef<HTMLDialogElement>(null);
  const masaDialog = useRef<HTMLDialogElement>(null);
  const searchForm = useRef<HTMLFormElement>(null);
  const chartDialog = useRef<HTMLDialogElement>(null);
  const [baseDates, setBaseDates] = useState<SunriseResult[]>();
  const [appliedBala, setAppliedBala] = useState<AppliedBalaInfo>();
  const [tempConditions, setTempConditions] = useState<FinderConditions>();
  const [baseReportConditions, setBaseReportConditions] = useState<FinderConditions>();
  const [hasTempConditions, setHasTempConditions] = useState(false);
  const [newProfileNameInput, setNewProfileNameInput] = useState<string>();
  const [chartPreview, setChartPreview] = useState<{ place: City; time: number }>();
  const [finderDefaults, setFinderDefaults] = useState(readAppSettings);
  const [customRules, setCustomRules] = useState(readCustomRules);
  function readAllEventProfileOverrides(eventList: FinderEvent[]): Record<string, FinderConditionOverrides> {
    const map: Record<string, FinderConditionOverrides> = {};
    for (const { id } of eventList) {
      for (const p of readEventProfiles(id)) {
        map[`${id}:${p.id}`] = readDefaultFinderOverrides(id, p.id);
      }
      if (!map[`${id}:default`]) {
        map[`${id}:default`] = readDefaultFinderOverrides(id, "default");
      }
    }
    return map;
  }

  const [eventOverrides, setEventOverrides] = useState(() => readAllEventProfileOverrides(events));
  useEffect(() => {
    const refreshFromRemote = () => {
      setProfiles(readEventProfiles(eventType));
      setEventOverrides(readAllEventProfileOverrides(events));
    };
    window.addEventListener("ejataka-remote-presets-updated", refreshFromRemote);
    return () => window.removeEventListener("ejataka-remote-presets-updated", refreshFromRemote);
  }, [eventType, events]);
  const [saveFailed, setSaveFailed] = useState(false);
  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];
  const profileLabel = activeProfile?.label ?? "Default";
  const effectiveEvent = resolveProfileEvent(eventType, activeProfile);
  const profileKey = `${eventType}:${activeProfileId}`;
  const overrides = eventOverrides[profileKey] ?? readDefaultFinderOverrides(eventType, activeProfileId);
  const conditions = resolveFinderConditions(finderDefaults.muhurtha, {
    ...overrides,
    customRules: overrides?.customRules ?? customRules.filter(({ events }) => events.includes(eventType)),
  }, finderDefaults.panchanga.masa, effectiveEvent);
  const conditionGroups = getFinderConditionGroups();
  const conflict = bhavaRuleConflict(conditions.bhavaRules);
  const endLimit = getFinderEndDate(from);
  const eventLabel = getFinderEventLabel(events, eventType, report?.eventLabel);
  const reportEventLabel = report ? getFinderEventLabel(events, report.eventType, report.eventLabel) : eventLabel;
  const activeEvent = events.find(({ id }) => id === eventType);
  const eventIncludesSecondPerson =
    finderEventIncludesSecondPerson(effectiveEvent, activeEvent?.includeSecondPerson)
    || activeProfile?.subCategory?.toLowerCase() === "marriage";
  const includeSecondPerson = report
    ? finderEventIncludesSecondPerson(report.eventType, report.includeSecondPerson)
    : eventIncludesSecondPerson;

  function selectEvent(id: SunriseEvent) {
    setEventType(id);
    try { localStorage.setItem("ejataka-muhurtha-active-event", id); } catch {}
    const eventProfs = readEventProfiles(id);
    setProfiles(eventProfs);
    const storedActive = readActiveProfileId(id);
    const nextActive = eventProfs.some((p) => p.id === storedActive) ? storedActive : (eventProfs[0]?.id ?? "default");
    setActiveProfileId(nextActive);
    setReport(undefined);
    setError("");
  }

  function selectProfile(profileId: string) {
    setActiveProfileId(profileId);
    writeActiveProfileId(eventType, profileId);
    setReport(undefined);
    setError("");
  }

  function addProfile(label: string, copyFromId: string) {
    const newId = `profile-${Date.now()}`;
    const newProfile: FinderProfile = { id: newId, label };
    const nextProfiles = [...profiles, newProfile];
    const sourceConditions = readDefaultFinderOverrides(eventType, copyFromId);
    saveFinderOverrides(eventType, sourceConditions, newId);
    writeEventProfiles(eventType, nextProfiles);
    setProfiles(nextProfiles);
    selectProfile(newId);
    setEventOverrides((current) => ({ ...current, [`${eventType}:${newId}`]: sourceConditions }));
  }

  function updateProfiles(next: FinderProfile[]) {
    writeEventProfiles(eventType, next);
    setProfiles(next);
    if (!next.some((p) => p.id === activeProfileId)) {
      selectProfile(next[0]?.id ?? "default");
    }
  }

  function deleteProfile(id: string) {
    removeFinderProfileOverrides(eventType, id);
    const next = profiles.filter((p) => p.id !== id);
    updateProfiles(next);
  }

  function updateEvents(next: FinderEvent[]) {
    writeFinderEvents(next);
    setEvents(next);
    const updatedEvent = next.find(({ id }) => id === eventType);
    if (activeEvent && !updatedEvent) {
      selectEvent(next.find(({ id }) => id === "general")?.id ?? next[0].id);
    } else if (updatedEvent && finderEventIncludesSecondPerson(eventType, updatedEvent.includeSecondPerson) !== eventIncludesSecondPerson) {
      setReport(undefined);
    }
  }

  function addEvent(label: string, useSecondPerson: boolean) {
    const created = addCustomFinderEvent(events, label, useSecondPerson);
    setEvents(created.events);
    setEventOverrides((current) => ({ ...current, [`${created.event.id}:default`]: created.conditions }));
    selectEvent(created.event.id);
  }

  async function loadSearch(saved: FinderReport) {
    setBusy(true);
    setReport(undefined);
    setError("");
    let dates = saved.dates;
    try {
      dates = await withFinderDateMasa(dates, saved.place);
    } catch {
      setError("Could not calculate the missing lunar months for this saved search.");
    } finally {
      setBusy(false);
    }
    setCities((current) => {
      const index = current.findIndex(({ key }) => key === saved.place.key);
      return index < 0 ? [...current, saved.place] : current.map((city, i) => i === index ? saved.place : city);
    });
    setPlaceKey(saved.place.key);
    setEventType(saved.eventType);
    const eventProfs = readEventProfiles(saved.eventType);
    setProfiles(eventProfs);
    const savedProfId = saved.profileId ?? "default";
    setActiveProfileId(savedProfId);
    writeActiveProfileId(saved.eventType, savedProfId);
    setFrom(saved.from);
    setTo(saved.to);
    setFromTime(saved.fromTime ?? "06:00");
    setToTime(saved.toTime ?? "12:30");
    setPerson(saved.person);
    setSecondPerson(saved.secondPerson);
    setEventOverrides((current) => ({ ...current, [`${saved.eventType}:${savedProfId}`]: saved.conditions }));
    setShowAll(false);
    setReport({ ...saved, dates });
    setBaseDates(dates);
    setBaseReportConditions(saved.conditions);
    setHasTempConditions(false);
    setAppliedBala(undefined);
  }

  function openSettingsDialog() {
    setFinderDefaults(readAppSettings());
    const rules = readCustomRules();
    setCustomRules(rules);
    const initialOverrides = readDefaultFinderOverrides(eventType, activeProfileId);
    setDialogSnapshot({
      overrides: JSON.parse(JSON.stringify(initialOverrides)),
      customRules: JSON.parse(JSON.stringify(rules)),
    });
    settingsDialog.current?.showModal();
  }

  function cancelSettingsDialog() {
    if (dialogSnapshot) {
      const key = `${eventType}:${activeProfileId}`;
      const { customRules: _snapshot, ...stored } = dialogSnapshot.overrides;
      saveFinderOverrides(eventType, stored, activeProfileId);
      setEventOverrides((current) => ({
        ...current,
        [key]: dialogSnapshot.overrides,
      }));
      writeCustomRules(dialogSnapshot.customRules);
      setCustomRules(dialogSnapshot.customRules);
    }
    settingsDialog.current?.close();
  }

  function changeConditions(changes: FinderConditionOverrides) {
    const key = `${eventType}:${activeProfileId}`;
    const next = { ...overrides, ...changes, options: { ...overrides?.options, ...changes.options } };
    setEventOverrides((current) => ({ ...current, [key]: next }));
    const { customRules: _snapshot, ...stored } = next;
    setSaveFailed(!saveFinderOverrides(eventType, stored, activeProfileId));
    if (report?.eventType === eventType) setReport(undefined);
  }

  function useCurrentCustomRules() {
    const key = `${eventType}:${activeProfileId}`;
    setEventOverrides((current) => {
      const { customRules: _snapshot, ...next } = current[key] ?? {};
      return { ...current, [key]: next };
    });
    setReport(undefined);
  }

  function updateCustomRules(next: FinderCustomRule[]) {
    writeCustomRules(next);
    setCustomRules(next);
    useCurrentCustomRules();
  }

  async function previewCustomRule(rule: FinderCustomRule, date: string, time: string) {
    const place = cities.find(({ key }) => key === placeKey);
    if (!place) throw new Error("Select the event location first.");
    const { previewFinderCustomRule } = await import("../lib/sunriseMuhurtha");
    return previewFinderCustomRule(rule, date, time, place, person, includeSecondPerson ? secondPerson : undefined);
  }

  function startNewSearch() {
    const dates = getFinderDefaultDates();
    setFrom(dates.from);
    setTo(dates.to);
    setFromTime("06:00");
    setToTime("12:30");
    setPerson(emptyBalaPerson());
    setSecondPerson(emptyBalaPerson());
    setReport(undefined);
    setBaseDates(undefined);
    setBaseReportConditions(undefined);
    setHasTempConditions(false);
    setNewProfileNameInput(undefined);
    setAppliedBala(undefined);
    setShowAll(false);
    setError("");
    searchForm.current?.querySelector("select")?.focus();
  }

  function openTempConditionsDialog() {
    if (!report) return;
    const cloned = JSON.parse(JSON.stringify(report.conditions)) as FinderConditions;
    const activeCustomRules = (cloned.customRules ?? customRules.filter(({ events: ruleEvents }) => ruleEvents.includes(report.eventType)))
      .map((rule) => ({ ...rule }));
    setTempConditions({ ...cloned, customRules: activeCustomRules });
    setConditionSearchQuery("");
    setConditionActiveOnly(false);
    setNewProfileNameInput(undefined);
    tempConditionsDialog.current?.showModal();
  }

  function resolveBlockingConditionKey(label: string): FinderConditionKey | undefined {
    const normalized = label.trim().toLowerCase();
    for (const group of conditionGroups) {
      for (const item of group.conditions) {
        if (item.label.toLowerCase() === normalized) return item.key;
      }
    }
    if (normalized.startsWith("guru bala")) return "guruBala";
    if (normalized.startsWith("tara bala")) return "taraBala";
    if (normalized.startsWith("chandra bala")) return "chandraBala";
    return undefined;
  }

  function saveTempAsNewProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!report || !newProfileNameInput) return;
    const trimmed = newProfileNameInput.trim();
    if (!trimmed) return;
    const targetEvent = report.eventType;
    const newId = `profile-${Date.now()}`;
    const existingProfiles = readEventProfiles(targetEvent);
    const baseProfile = existingProfiles.find((p) => p.id === report.profileId);
    const newProfile: FinderProfile = {
      id: newId,
      label: trimmed,
      ...(baseProfile?.subCategory ? { subCategory: baseProfile.subCategory } : {}),
      ...(baseProfile?.sourceEvent ? { sourceEvent: baseProfile.sourceEvent } : {}),
    };
    const nextProfiles = [...existingProfiles, newProfile];
    const { customRules: _customRules, ...storedOverrides } = report.conditions;
    saveFinderOverrides(targetEvent, storedOverrides, newId);
    writeEventProfiles(targetEvent, nextProfiles);
    writeActiveProfileId(targetEvent, newId);
    if (targetEvent === eventType) {
      setProfiles(nextProfiles);
      setActiveProfileId(newId);
    }
    setEventOverrides((current) => ({ ...current, [`${targetEvent}:${newId}`]: storedOverrides }));
    setReport((current) => current ? { ...current, profileId: newId, profileLabel: trimmed } : undefined);
    setBaseReportConditions(report.conditions);
    setHasTempConditions(false);
    setNewProfileNameInput(undefined);
  }

  function changeTempConditions(changes: FinderConditionOverrides) {
    setTempConditions((current) => current ? {
      ...current,
      ...changes,
      options: { ...current.options, ...changes.options },
      bhavaRules: changes.bhavaRules ? { ...current.bhavaRules, ...changes.bhavaRules } : current.bhavaRules,
    } : current);
  }

  async function rerunReportWithConditions(nextConditions: FinderConditions, isTemp: boolean) {
    if (!report || busy) return;
    const ruleConflict = bhavaRuleConflict(nextConditions.bhavaRules);
    if (ruleConflict) {
      setError(ruleConflict);
      return;
    }
    setBusy(true);
    setError("");
    setProgress("Recalculating dates with updated conditions...");
    try {
      const { searchSunriseDates } = await import("../lib/sunriseMuhurtha");
      const secondBirth = includeSecondPerson ? report.secondPerson : emptyBalaPerson();
      const dates = await searchSunriseDates(
        report.from, report.to, report.place, report.person,
        (completed, total) => setProgress(`Checked ${completed} of ${total} days.`),
        report.eventType, secondBirth, nextConditions, includeSecondPerson,
        report.fromTime, report.toTime,
      );
      setReport((current) => current ? {
        ...current,
        conditions: nextConditions,
        dates,
      } : undefined);
      setBaseDates(dates);
      setHasTempConditions(isTemp);
    } catch (problem) {
      console.error(problem);
      setError(problem instanceof Error ? problem.message : "Could not recalculate dates. Please try again.");
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  function applyTempConditions() {
    if (!tempConditions) return;
    const nextConditions = tempConditions;
    tempConditionsDialog.current?.close();
    // Let the browser paint the closed dialog immediately before running the heavy scan
    requestAnimationFrame(() => {
      setTimeout(() => {
        void rerunReportWithConditions(nextConditions, true);
      }, 0);
    });
  }

  function handleResetTempConditions() {
    if (!baseReportConditions) return;
    void rerunReportWithConditions(baseReportConditions, false);
  }

  function handleRevertDiffItem(item: ConditionDiffItem) {
    if (!baseReportConditions || !report || busy) return;
    const next = revertConditionDiffItem(baseReportConditions, report.conditions, item);
    const remaining = summarizeConditionDiff(baseReportConditions, next);
    void rerunReportWithConditions(next, remaining.length > 0);
  }

  function handleApplyInline() {
    if (!report || !baseDates) {
      setError("Please search or load Muhurtha dates first before applying Bala.");
      return;
    }
    if (!person.nakshatra || !person.pada) {
      setError("Please select Birth Nakshatra and Pada above first to apply Bala.");
      searchForm.current?.querySelector("select")?.focus();
      return;
    }
    if (includeSecondPerson && (!secondPerson.nakshatra || !secondPerson.pada)) {
      setError("Please select Birth Nakshatra and Pada for Person 2 above.");
      return;
    }
    setError("");

    const updated = applyBalaToSunriseResults(
      baseDates,
      report.place,
      person,
      undefined,
      includeSecondPerson ? secondPerson : undefined,
      includeSecondPerson,
      report.conditions,
    );

    const info: AppliedBalaInfo = {
      person,
      secondPerson: includeSecondPerson ? secondPerson : undefined,
      includeSecondPerson,
    };

    setReport((current) => current ? {
      ...current,
      dates: updated,
      person,
      secondPerson: includeSecondPerson ? secondPerson : emptyBalaPerson(),
      includeSecondPerson,
    } : undefined);
    setAppliedBala(info);
  }

  function handleClearBala() {
    if (!report || !baseDates) return;
    setReport((current) => current ? {
      ...current,
      dates: baseDates,
    } : undefined);
    setAppliedBala(undefined);
    setError("");
  }

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const place = cities.find(({ key }) => key === placeKey);
    if (!place || busy) return;
    if (conflict) {
      setError(conflict);
      return;
    }
    if (fromTime && toTime && fromTime >= toTime) {
      setError("The end time must follow the start time.");
      return;
    }
    setBusy(true);
    setError("");
    setProgress("Loading calculations...");
    setReport(undefined);
    setBaseDates(undefined);
    setBaseReportConditions(undefined);
    setHasTempConditions(false);
    setNewProfileNameInput(undefined);
    setAppliedBala(undefined);
    setShowAll(false);
    try {
      const { searchSunriseDates } = await import("../lib/sunriseMuhurtha");
      const secondBirth = includeSecondPerson ? secondPerson : emptyBalaPerson();
      const dates = await searchSunriseDates(from, to, place, person, (completed, total) => {
        setProgress(`Checked ${completed} of ${total} days.`);
      }, effectiveEvent, secondBirth, conditions, includeSecondPerson, fromTime || undefined, toTime || undefined);
      setReport({
        place, eventType, eventLabel, profileId: activeProfileId, profileLabel: activeProfile?.label,
        from, to, fromTime: fromTime || undefined, toTime: toTime || undefined,
        person, secondPerson: secondBirth, includeSecondPerson, conditions, dates,
      });
      setBaseDates(dates);
      setBaseReportConditions(conditions);
      setHasTempConditions(false);
      setAppliedBala(undefined);
    } catch (problem) {
      console.error(problem);
      setError(problem instanceof Error ? problem.message : "Could not complete the search. Please try again.");
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  const matchingDates = report?.dates.filter(({ passed }) => passed) ?? [];
  const visibleDates = showAll && report ? report.dates : matchingDates;
  const masaGroups = groupFinderDatesByMasa(visibleDates);
  const blockingSummaries = report ? getBlockingConditionSummaries(report.dates).slice(0, 6) : [];
  const availableTempCustomRules = (() => {
    const targetEvent = report?.eventType ?? eventType;
    const byId = new Map<string, FinderCustomRule>();
    for (const rule of customRules.filter(({ events: ruleEvents }) => ruleEvents.includes(targetEvent))) {
      byId.set(rule.id, rule);
    }
    for (const rule of report?.conditions.customRules ?? []) {
      if (!byId.has(rule.id)) byId.set(rule.id, rule);
    }
    return [...byId.values()];
  })();
  const tempDiff = hasTempConditions && baseReportConditions && report
    ? summarizeConditionDiff(baseReportConditions, report.conditions)
    : undefined;

  async function downloadDates() {
    if (!report || !visibleDates.length) return;
    setError("");
    try {
      const csv = await exportFinderDates(visibleDates, report.place);
      const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "muhurtha-finder-dates.csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Could not export the displayed dates.");
    }
  }

  const displayTime = report && new Intl.DateTimeFormat("en-IN", {
    timeStyle: "short", timeZone: report.place.timeZone,
  });
  return (
    <main className={`sunrise-finder${embedded ? " is-embedded" : ""}`}>
      <header className="finder-header">
        <h1>Muhurtha Finder</h1>
        <div className="finder-header-controls">
          <label className="finder-event-field">
            Topic
            <select value={eventType} disabled={busy} onChange={(event) => {
              const value = event.target.value;
              if (value === "manage-events") eventManager.current?.showModal();
              else selectEvent(value as SunriseEvent);
            }}>
              {events.map(({ id, label }) => (
                <option key={id} value={id}>{label}</option>
              ))}
              {!events.some(({ id }) => id === eventType) && <option value={eventType}>{eventLabel}</option>}
              <option value="manage-events">+ Manage</option>
            </select>
          </label>
          <label className="finder-event-field">
            Profile
            <select value={activeProfileId} disabled={busy} onChange={(event) => {
              const value = event.target.value;
              if (value === "manage-profiles") profileManager.current?.showModal();
              else selectProfile(value);
            }}>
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
                    {ungrouped.map(({ id, label: pLabel }) => (
                      <option key={id} value={id}>{pLabel}</option>
                    ))}
                    {Array.from(groups.entries()).map(([sub, items]) => (
                      <optgroup key={sub} label={sub}>
                        {items.map(({ id, label: pLabel }) => (
                          <option key={id} value={id}>{pLabel}</option>
                        ))}
                      </optgroup>
                    ))}
                  </>
                );
              })()}
              <option value="manage-profiles">+ Manage</option>
            </select>
          </label>
          <button className="finder-gear" type="button" aria-label="Search conditions" title="Search conditions"
            aria-haspopup="dialog" disabled={busy} onClick={openSettingsDialog}>
            <Settings size={22} aria-hidden="true" />
          </button>
          {onOpenRuleStudio && (
            <button className="finder-gear" type="button" aria-label="Custom Code" title="Custom Code"
              disabled={busy} onClick={onOpenRuleStudio}>
              <Code2 size={20} aria-hidden="true" />
            </button>
          )}
          <a className="finder-advanced" href="./index.html?page=muhurtha-analyzer"
            aria-label="Muhurtha Analyzer" title="Muhurtha Analyzer">
            <SlidersHorizontal size={16} aria-hidden="true" />
          </a>
        </div>
      </header>

      <FinderEventManager dialog={eventManager} events={events} onAdd={addEvent} onUpdate={updateEvents} />
      <FinderProfileManager
        dialog={profileManager}
        event={eventType}
        eventLabel={eventLabel}
        profiles={profiles}
        activeProfileId={activeProfileId}
        onSelect={selectProfile}
        onAdd={addProfile}
        onImport={(imported) => {
          const updated = readEventProfiles(eventType);
          setProfiles(updated);
          setEventOverrides((current) => ({
            ...current,
            [`${eventType}:${imported.id}`]: readDefaultFinderOverrides(eventType, imported.id),
          }));
          selectProfile(imported.id);
        }}
        onUpdate={updateProfiles}
        onDelete={deleteProfile}
        sharePage="muhurtha-finder"
        copyTargetTopics={events.filter((ev) => ev.id !== "preset" && ev.id !== eventType)}
        onCopyToTopic={(sourceProfile, targetEventId) => {
          const destEvent = targetEventId as SunriseEvent;
          const sourceConditions = readDefaultFinderOverrides(eventType, sourceProfile.id);
          const targetProfiles = readEventProfiles(destEvent);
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
          saveFinderOverrides(destEvent, sourceConditions, newId);
          writeEventProfiles(destEvent, [...targetProfiles, nextProfile]);
          setEventOverrides((current) => ({
            ...current,
            [`${destEvent}:${newId}`]: sourceConditions,
          }));
        }}
        onImportFromUrl={async (url, existingProfileId) => {
          const res = await importMuhurthaProfileFromUrl(url, eventType, existingProfileId);
          setProfiles(readEventProfiles(res.eventId));
          setEventOverrides((current) => ({
            ...current,
            [`${res.eventId}:${res.profileId}`]: readDefaultFinderOverrides(res.eventId, res.profileId),
          }));
          if (!existingProfileId) {
            selectProfile(res.profileId);
          }
        }}
        onSyncAll={async () => {
          const { updatedCount } = await syncAllMuhurthaProfiles(events.map((ev) => ev.id));
          setProfiles(readEventProfiles(eventType));
          setEventOverrides(readAllEventProfileOverrides(events));
          return updatedCount;
        }}
      />
      {syncStatusMsg && (
        <div className="ja-toast" role="status" aria-live="polite">
          {syncStatusMsg}
        </div>
      )}
      <dialog
        ref={sharedImportDialog}
        className="finder-condition-dialog ja-shared-import-dialog"
        aria-labelledby="mf-muhurtha-shared-import-title"
        onCancel={(e) => {
          e.preventDefault();
          if (!importingSharedUrl) closeSharedImportDialog();
        }}
      >
        <form className="ja-shared-import-body" onSubmit={confirmSharedUrlImport}>
          <div className="ja-shared-import-header">
            <Download size={20} aria-hidden="true" />
            <h2 id="mf-muhurtha-shared-import-title">Import Shared Profile</h2>
          </div>
          <p className="ja-shared-import-subtitle">
            Choose which event/topic you want to save this shared Muhurtha profile into:
          </p>
          {pendingImportUrl && (
            <p className="ja-shared-import-url">{pendingImportUrl}</p>
          )}
          <div className="ja-shared-import-fields">
            <label className="ja-shared-import-field">
              <span>Target Event / Topic</span>
              <select
                value={importTargetEventId}
                onChange={(e) => {
                  setImportTargetEventId(e.target.value);
                  setImportSharedError("");
                }}
                disabled={importingSharedUrl}
              >
                {events
                  .filter((ev) => ev.id !== "preset")
                  .map((ev) => (
                    <option key={ev.id} value={ev.id}>{ev.label}</option>
                  ))}
              </select>
            </label>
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
      <SavedFinderSearchesDialog dialog={savedDialog} report={report} eventLabel={reportEventLabel} onLoad={loadSearch} />
      <FinderMasaDialog dialog={masaDialog} fromDate={from}
        place={cities.find(({ key }) => key === placeKey) ?? cities[0]}
        ayanamsha={finderDefaults.ayanamsha} />

      <dialog ref={settingsDialog} className="finder-condition-dialog" aria-labelledby="finder-conditions-title" onCancel={cancelSettingsDialog}>
        <div className="finder-condition-content">
          <h2 id="finder-conditions-title">Search Conditions</h2>
          <p>{eventLabel} · <strong>{profileLabel}</strong></p>
          <p>Choose the values to allow for this profile. Turn off a filter to skip it.</p>
          {saveFailed && <p role="status">Browser storage is unavailable. Changes apply until this page is closed.</p>}
          {conflict && <p className="finder-error" role="alert">{conflict}</p>}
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
              {["Lagna", "Chandra", "Guru", "Aspect", "Conjunction", "Dosha"].map((chip) => (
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
          <FinderConditionGroups key={`groups-${eventType}-${activeProfileId}`} groups={conditionGroups} conditions={conditions} onChange={changeConditions}
            searchQuery={conditionSearchQuery} activeOnly={conditionActiveOnly} />
          <FinderBhavaSettings key={`bhava-${eventType}-${activeProfileId}`} selections={conditions.bhavaRules}
            onChange={(key, selection) => changeConditions({ bhavaRules: { ...overrides?.bhavaRules, [key]: selection } })}
            searchQuery={conditionSearchQuery} activeOnly={conditionActiveOnly} />
          {overrides?.customRules && <p className="finder-custom-snapshot">
            This search uses its saved custom conditions.{" "}
            <button type="button" className="finder-save-button" onClick={useCurrentCustomRules}>Use current conditions</button>
          </p>}
          <FinderCustomRuleSettings key={`custom-${eventType}`} rules={customRules} event={eventType} date={from}
            placeLabel={cities.find(({ key }) => key === placeKey)?.name ?? "event location"}
            onSave={updateCustomRules} onPreview={previewCustomRule} />
        </div>
        <div className="finder-condition-footer">
          <button type="button" className="finder-cancel-btn" onClick={cancelSettingsDialog}>
            Cancel
          </button>
          <button type="button" className="finder-done-btn" onClick={() => settingsDialog.current?.close()}>
            Done
          </button>
        </div>
      </dialog>

      <dialog ref={tempConditionsDialog} className="finder-condition-dialog" aria-labelledby="finder-temp-conditions-title">
        <div className="finder-condition-content">
          <h2 id="finder-temp-conditions-title">Temporary Search Conditions</h2>
          <p>{reportEventLabel}{report?.profileLabel && report.profileLabel !== "Default" ? ` · ${report.profileLabel}` : ""}</p>
          <p>Temporarily add or remove conditions for these search results. Changes are <strong>not saved</strong> to your profile.</p>
          {tempConditions && bhavaRuleConflict(tempConditions.bhavaRules) && (
            <p className="finder-error" role="alert">{bhavaRuleConflict(tempConditions.bhavaRules)}</p>
          )}
          {tempConditions && blockingSummaries.length > 0 && (
            <div className="finder-blocking-strip">
              <span className="finder-blocking-title">Blocking this search (click to toggle/locate):</span>
              <div className="finder-quick-chips" role="group" aria-label="Top blocking conditions">
                {blockingSummaries.map(({ label, days, slots }) => {
                  const matchedKey = resolveBlockingConditionKey(label);
                  const customName = label.startsWith("Custom · ") ? label.slice("Custom · ".length) : undefined;
                  const customRule = customName
                    ? availableTempCustomRules.find((r) => r.name === customName)
                    : undefined;
                  const isEnabled = matchedKey
                    ? Boolean(tempConditions[matchedKey])
                    : customRule
                      ? (tempConditions.customRules ?? []).some((r) => r.id === customRule.id)
                      : true;
                  const countText = days ? `${days}d` : `${slots}s`;
                  return (
                    <button
                      key={label}
                      type="button"
                      className={`finder-chip finder-blocking-chip${!isEnabled ? " is-relaxed" : ""}`}
                      onClick={() => {
                        if (matchedKey) {
                          changeTempConditions({ [matchedKey]: !isEnabled });
                        } else if (customRule) {
                          setTempConditions((current) => {
                            if (!current) return current;
                            const existing = current.customRules ?? [];
                            const nextRules = isEnabled
                              ? existing.filter((r) => r.id !== customRule.id)
                              : [...existing, customRule];
                            return { ...current, customRules: nextRules };
                          });
                        } else {
                          setConditionActiveOnly(false);
                          setConditionSearchQuery(label);
                        }
                      }}
                      title={matchedKey || customRule
                        ? `Click to ${isEnabled ? "turn off" : "turn back on"} ${label}`
                        : `Filter conditions by ${label}`}
                    >
                      {label} ({countText})
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="finder-filter-toolbar">
            <div className="finder-search-input-wrapper">
              <Search size={16} className="finder-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="finder-condition-search-input"
                placeholder="Search conditions, planets, bhavas, doshas..."
                value={conditionSearchQuery}
                onChange={(e) => setConditionSearchQuery(e.target.value)}
                aria-label="Search temporary conditions"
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
              {["Lagna", "Chandra", "Guru", "Aspect", "Conjunction", "Dosha"].map((chip) => (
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
          {tempConditions && <>
            <FinderConditionGroups
              key={`temp-groups-${report?.eventType ?? eventType}`}
              groups={conditionGroups}
              conditions={tempConditions}
              onChange={changeTempConditions}
              searchQuery={conditionSearchQuery}
              activeOnly={conditionActiveOnly}
            />
            <FinderBhavaSettings
              key={`temp-bhava-${report?.eventType ?? eventType}`}
              selections={tempConditions.bhavaRules}
              onChange={(key, selection) => changeTempConditions({ bhavaRules: { ...tempConditions.bhavaRules, [key]: selection } })}
              searchQuery={conditionSearchQuery}
              activeOnly={conditionActiveOnly}
            />
            {availableTempCustomRules.length > 0 && (() => {
              const activeIds = new Set((tempConditions.customRules ?? []).map((r) => r.id));
              const q = conditionSearchQuery.trim().toLowerCase();
              const visibleCustom = availableTempCustomRules.filter((rule) => {
                if (conditionActiveOnly && !activeIds.has(rule.id)) return false;
                if (!q) return true;
                return rule.name.toLowerCase().includes(q) || "custom".includes(q);
              });
              if (visibleCustom.length === 0) return null;
              return (
                <details
                  className="finder-condition-group"
                  open={Boolean(conditionSearchQuery || conditionActiveOnly) ? true : undefined}
                >
                  <summary>
                    Custom Rules{" "}
                    <span>
                      {availableTempCustomRules.filter((r) => activeIds.has(r.id)).length} / {availableTempCustomRules.length} enabled
                    </span>
                  </summary>
                  {visibleCustom.map((rule) => (
                    <label key={rule.id}>
                      <input
                        type="checkbox"
                        checked={activeIds.has(rule.id)}
                        onChange={(event) => {
                          const checked = event.target.checked;
                          setTempConditions((current) => {
                            if (!current) return current;
                            const existing = current.customRules ?? [];
                            const nextRules = checked
                              ? (existing.some((r) => r.id === rule.id) ? existing : [...existing, rule])
                              : existing.filter((r) => r.id !== rule.id);
                            return { ...current, customRules: nextRules };
                          });
                        }}
                      />
                      {rule.name}
                    </label>
                  ))}
                </details>
              );
            })()}
          </>}
        </div>
        <div className="finder-condition-footer">
          <button type="button" className="finder-cancel-btn" onClick={() => tempConditionsDialog.current?.close()}>
            Cancel
          </button>
          <button
            type="button"
            className="finder-done-btn"
            disabled={busy || Boolean(tempConditions && bhavaRuleConflict(tempConditions.bhavaRules))}
            onClick={applyTempConditions}
          >
            Apply to Results
          </button>
        </div>
      </dialog>

      <dialog ref={chartDialog} className="finder-chart-dialog" aria-labelledby="finder-chart-title"
        onClose={() => setChartPreview(undefined)}>
        {chartPreview && <Suspense fallback={<header className="finder-chart-header">
          <p id="finder-chart-title" role="status">Loading chart…</p>
          <form method="dialog"><button type="submit" aria-label="Close chart">X</button></form>
        </header>}>
          <SunriseChartPreview place={chartPreview.place} initialTime={chartPreview.time} />
        </Suspense>}
      </dialog>

      <form ref={searchForm} className="finder-panel" onSubmit={search}>
        <fieldset className="finder-form-row finder-birth-row" aria-label="Birth details" disabled={busy}>
          <BirthFields person={person} prefix={includeSecondPerson ? "Person 1 " : ""} onChange={setPerson} />
          {includeSecondPerson && <div className="finder-second-birth">
            <BirthFields person={secondPerson} prefix="Person 2 " onChange={setSecondPerson} />
          </div>}
        </fieldset>
        <fieldset className="finder-form-row finder-date-row" aria-label="Date and time range" disabled={busy}>
          <div className="finder-datetime-field">
            <span className="finder-field-label">From Date & Time</span>
            <div className="finder-datetime-inputs">
              <input
                type="date"
                required
                aria-label="From Date"
                value={from}
                onChange={(event) => {
                  const nextFrom = event.target.value;
                  const nextLimit = getFinderEndDate(nextFrom);
                  if (nextLimit && (to === endLimit || to < nextFrom || to > nextLimit)) setTo(nextLimit);
                  setFrom(nextFrom);
                }}
              />
              <input
                type="time"
                aria-label="From Time"
                value={fromTime}
                onChange={(event) => setFromTime(event.target.value)}
                title="Earliest time (optional, defaults to sunrise)"
              />
            </div>
          </div>
          <div className="finder-datetime-field">
            <span className="finder-field-label">To Date & Time</span>
            <div className="finder-datetime-inputs">
              <input
                type="date"
                required
                aria-label="To Date"
                min={from || undefined}
                max={endLimit || undefined}
                value={to}
                onChange={(event) => setTo(event.target.value)}
              />
              <input
                type="time"
                aria-label="To Time"
                value={toTime}
                onChange={(event) => setToTime(event.target.value)}
                title="Latest time (optional, defaults to sunset)"
              />
            </div>
          </div>
        </fieldset>
        <fieldset className="finder-form-row finder-actions-row" aria-label="Location and search actions" disabled={busy}>
          <div className="finder-saved-buttons-row">
            <button type="button" className="finder-save-button finder-open-saved" disabled={busy}
              aria-haspopup="dialog" onClick={() => savedDialog.current?.showModal()}>Saved Searches</button>
            <button type="button" className="finder-save-button finder-open-saved" disabled={busy}
              aria-haspopup="dialog" onClick={() => masaDialog.current?.showModal()}>Maasa</button>
          </div>
          <label className="finder-location-field">
            Event Location
            <select required value={placeKey} onChange={(event) => setPlaceKey(event.target.value)}>
              {cities.map((city) => <option key={city.key} value={city.key}>{city.name}</option>)}
            </select>
          </label>
          <button type="submit" className="finder-submit-btn">{busy ? "Checking Dates..." : "Find Dates"}</button>
        </fieldset>
        {error && <p className="finder-error" role="alert">{error}</p>}
        <p className="finder-progress" role="status">{progress}</p>
      </form>

      {report && <section aria-labelledby="results-heading" className="finder-panel">
        <div className="results-heading">
          <div>
            <h2 id="results-heading">Search Results</h2>
            <p role="status">{reportEventLabel}{report.profileLabel && report.profileLabel !== "Default" ? ` · ${report.profileLabel}` : ""} · {report.place.name} · {matchingDates.length} of {report.dates.length} dates matched.</p>
          </div>
          <div className="finder-results-controls">
            <button type="button" className="finder-save-button" onClick={startNewSearch}>New</button>
            <button type="button" className="finder-save-button" aria-haspopup="dialog"
              onClick={() => savedDialog.current?.showModal()}>
              <Save size={15} aria-hidden="true" /> Save
            </button>
            <button type="button" className="finder-save-button finder-apply-btn"
              onClick={handleApplyInline}
              title="Apply selected Nakshatra and Pada to current results without re-scanning">
              <Sparkles size={15} aria-hidden="true" /> Apply Bala
            </button>
            <button type="button" className="finder-save-button" aria-haspopup="dialog"
              disabled={busy}
              onClick={openTempConditionsDialog}
              title="Temporarily add or remove conditions for these results without saving to the profile">
              <SlidersHorizontal size={15} aria-hidden="true" /> Conditions
            </button>
            <button type="button" className="finder-save-button" disabled={!visibleDates.length}
              onClick={() => void downloadDates()}>CSV</button>
            <label className="all-dates">
              <input type="checkbox" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} />
              Show All Dates
            </label>
          </div>
        </div>
        {appliedBala && (
          <div className="finder-applied-bala-banner">
            <span className="finder-applied-label">
              <strong>Birth Bala Applied:</strong> {appliedBala.person.nakshatra} (Pada {appliedBala.person.pada})
              {appliedBala.includeSecondPerson && appliedBala.secondPerson?.nakshatra ? ` & ${appliedBala.secondPerson.nakshatra} (Pada ${appliedBala.secondPerson.pada})` : ""}
            </span>
            <button
              type="button"
              className="finder-applied-clear-btn"
              onClick={handleClearBala}
              title="Remove Bala filter and restore all matching dates"
            >
              Clear
            </button>
          </div>
        )}
        {hasTempConditions && (
          <div className="finder-applied-bala-banner finder-temp-conditions-banner">
            <div className="finder-applied-label">
              <strong>Temporary Conditions Active:</strong> Results updated temporarily (profile unchanged).
              {tempDiff && tempDiff.length > 0 && (
                <div className="finder-temp-diff">
                  {tempDiff.map((item) => {
                    const prefix = item.kind === "removed" ? "Removed" : item.kind === "added" ? "Added" : "Modified";
                    const itemKey = `${item.kind}-${item.target}-${"key" in item ? item.key : item.id}`;
                    return (
                      <span key={itemKey} className={`finder-diff-tag is-${item.kind}`}>
                        <span>{prefix}: {item.label}</span>
                        <button
                          type="button"
                          className="finder-diff-revert-btn"
                          disabled={busy}
                          onClick={() => handleRevertDiffItem(item)}
                          aria-label={`Restore ${item.label} to profile setting`}
                          title={`Restore ${item.label} to profile setting`}
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="finder-banner-actions">
              {newProfileNameInput === undefined ? (
                <>
                  <button
                    type="button"
                    className="finder-applied-clear-btn"
                    onClick={openTempConditionsDialog}
                    disabled={busy}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="finder-applied-clear-btn"
                    onClick={() => {
                      const baseName = report?.profileLabel && report.profileLabel !== "Default"
                        ? report.profileLabel
                        : reportEventLabel;
                      setNewProfileNameInput(`${baseName} (Relaxed)`);
                    }}
                    disabled={busy}
                    title="Save these temporary conditions as a new profile without altering the original"
                  >
                    Save as New Profile
                  </button>
                  <button
                    type="button"
                    className="finder-applied-clear-btn"
                    onClick={handleResetTempConditions}
                    disabled={busy}
                    title="Restore original profile conditions and re-scan results"
                  >
                    Reset to Profile
                  </button>
                </>
              ) : (
                <form className="finder-save-profile-inline" onSubmit={saveTempAsNewProfile}>
                  <input
                    type="text"
                    value={newProfileNameInput}
                    onChange={(event) => setNewProfileNameInput(event.target.value)}
                    placeholder="New profile name"
                    aria-label="New profile name"
                    required
                    autoFocus
                  />
                  <button type="submit" className="finder-applied-clear-btn">Save</button>
                  <button
                    type="button"
                    className="finder-applied-clear-btn"
                    onClick={() => setNewProfileNameInput(undefined)}
                  >
                    Cancel
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
        {matchingDates.length === 0 && <>
          {!showAll && <p>No dates in this range matched the selected criteria.</p>}
          <RejectionDetails dates={report.dates} />
        </>}
        {[...masaGroups].map(([masa, dates]) => {
          const matchedCount = dates.filter((d) => d.passed).length;
          return (
          <div key={masa} className="finder-masa-group">
            <h3 className="finder-masa-heading">{masa ? `${masa} Maasa (${matchedCount})` : `Lunar Month Unavailable (${matchedCount})`}</h3>
            {dates.map((result) => {
              const ranges = result.ranges ?? groupMatchingTimes(result.candidates, result.exclusions);
              return <div key={result.dateKey} className="finder-date">
                <details className="finder-day-details">
                  <summary>
                    <span>{formatResultDate(result.dateKey)}</span>
                    <span className={result.passed ? "passed" : "failed"}>{result.passed ? "Matched" : "Did Not Match"}</span>
                  </summary>
                  <dl>{result.checks
                    .filter(({ label, enabled }) => enabled || !label.includes("Bala"))
                    .map(({ label, value, enabled, passed }) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                      <dd className={enabled ? (passed ? "passed" : "failed") : "ignored"}>{enabled ? (passed ? "Pass" : "Fail") : "Ignored"}</dd>
                    </div>
                  ))}</dl>
                  {result.scanTimes && <div className="candidate-times">
                    <h4>Matching Time Ranges</h4>
                    {result.candidates.length === 0
                      ? <p>Daytime search is available after the sunrise checks pass.</p>
                      : ranges.length > 0
                        ? <table role="table" aria-label="Matching time ranges">
                          <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Lagna</th><th role="columnheader" scope="col">From Time</th><th role="columnheader" scope="col">To Time</th><th role="columnheader" scope="col">Matched Conditions</th></tr></thead>
                          <tbody role="rowgroup">{ranges.map(({ from, to, lagna }) => (
                            <tr role="row" key={from}>
                              <td role="cell"><span className="finder-mobile-label" aria-hidden="true">Lagna</span>{lagna}</td>
                              <td role="cell"><span className="finder-mobile-label" aria-hidden="true">From Time</span>{displayTime?.format(from)}</td>
                              <td role="cell"><span className="finder-mobile-label" aria-hidden="true">To Time</span>{displayTime?.format(to)}</td>
                              <td role="cell" className="finder-conditions-cell">
                                <span className="finder-mobile-label" aria-hidden="true">Matched Conditions</span>
                                {result.timeConditions.houseRules.length > 0 && <ul>
                                  {result.timeConditions.houseRules.map((rule) => <li key={rule}>{rule}</li>)}
                                </ul>}
                                {result.timeConditions.houseRules.length === 0 && result.timeConditions.doshaChecks.length === 0
                                  && "No time conditions enabled"}
                                {result.timeConditions.doshaChecks.length > 0 && <details className="time-checks">
                                  <summary>{result.timeConditions.doshaChecks.length} dosha checks passed</summary>
                                  <ul>{result.timeConditions.doshaChecks.map((label) => <li key={label}>{label} clear</li>)}</ul>
                                </details>}
                              </td>
                            </tr>
                          ))}</tbody>
                        </table>
                        : <p>No sampled times met the event rules.</p>}
                  </div>}
                </details>
                <button type="button" className="finder-open-chart" aria-haspopup="dialog"
                  aria-label={`Chart for ${displayDate.format(new Date(result.dateKey))}`} onClick={() => {
                    setChartPreview({ place: report.place, time: ranges[0]?.from ?? Math.ceil(result.sunrise / 1000) * 1000 });
                    chartDialog.current?.showModal();
                  }}>
                  Chart
                </button>
              </div>;
            })}
          </div>
          );
        })}
      </section>}
    </main>
  );
}

