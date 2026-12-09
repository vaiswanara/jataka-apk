import {
  isCaseStudyPack,
  readRemoteCaseStudyPacks,
  writeRemoteCaseStudyPacks,
} from "./caseStudyPacks";
import { DEFAULT_CONFIG, loadServerConfig } from "./config";
import {
  readAnalyzerCustomRules,
  readAnalyzerProfiles,
  readAnalyzerTopics,
  saveAnalyzerOverrides,
  writeAnalyzerCustomRules,
  writeAnalyzerProfiles,
  writeAnalyzerTopics,
  type AnalyzerConditionOverrides,
  type AnalyzerTopic,
} from "./jatakaAnalyzer";
import {
  readMatchProfiles,
  readMatchTopics,
  writeMatchProfiles,
  writeMatchTopics,
  type MatchProfile,
} from "./matchConditions";
import { normalizeBhavaSelections } from "./sunriseBhavaRules";
import { isCustomRuleList, type FinderCustomRule } from "./sunriseCustomRules";
import type { SunriseEvent } from "./sunriseEventRules";
import {
  normalizeFinderOverrides,
  readEventProfiles,
  saveFinderOverrides,
  writeEventProfiles,
  type FinderConditionOverrides,
} from "./sunriseFinderConditions";

export const REMOTE_PRESETS_UPDATED_EVENT = "ejataka-remote-presets-updated";
const REMOTE_PRESET_HASHES_KEY = "ejataka-remote-preset-hashes";
const REMOTE_JATAKA_PRESETS_KEY = "ejataka-remote-jataka-presets";

export type RemotePresetModule = "jataka-analyzer" | "muhurtha-finder" | "match-finder" | "case-studies";

export interface RemotePresetEntry {
  id: string;
  module: RemotePresetModule;
  subCategory: string;
  name: string;
  fileName: string;
  path: string;
  isDefault?: boolean;
  hash: string;
}

interface RemotePresetsIndex {
  version: number;
  generatedAt?: string;
  presets: RemotePresetEntry[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function readStoredHashes(): Record<string, string> {
  try {
    const raw = JSON.parse(localStorage.getItem(REMOTE_PRESET_HASHES_KEY) ?? "null");
    if (isRecord(raw)) {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(raw)) {
        if (typeof v === "string") out[k] = v;
      }
      return out;
    }
  } catch { /* ignore */ }
  return {};
}

function writeStoredHashes(hashes: Record<string, string>): void {
  try {
    localStorage.setItem(REMOTE_PRESET_HASHES_KEY, JSON.stringify(hashes));
  } catch { /* ignore */ }
}

function formatPresetLabel(entry: RemotePresetEntry): string {
  if (entry.subCategory && entry.subCategory !== "General") {
    return `${entry.subCategory} · ${entry.name}`;
  }
  return entry.name;
}

function applyMatchFinderPreset(entry: RemotePresetEntry, data: unknown): boolean {
  if (!isRecord(data)) return false;
  const profilesByTopic = isRecord(data.profilesByTopic) ? data.profilesByTopic : null;
  const sourceList = Array.isArray(profilesByTopic?.general)
    ? profilesByTopic.general
    : Array.isArray(data.profiles)
      ? data.profiles
      : isRecord(data.rules)
        ? [data]
        : [];
  const remoteProfile = sourceList.find((p): p is MatchProfile => isRecord(p) && isRecord(p.rules));
  if (!remoteProfile) return false;

  const remoteTopicId = "preset";
  const existingTopics = readMatchTopics();
  if (!existingTopics.some((t) => t.id === remoteTopicId)) {
    writeMatchTopics([...existingTopics, { id: remoteTopicId, label: "Preset", scope: "both" }]);
  }

  const targetTopics = entry.isDefault ? ["general", remoteTopicId] : [remoteTopicId];
  let savedAny = false;
  for (const tid of targetTopics) {
    const existing = readMatchProfiles(tid);
    if (entry.isDefault) {
      const updatedDefault: MatchProfile = {
        ...remoteProfile,
        id: "default",
        name: "Default",
        isBuiltIn: true,
      };
      const rest = existing.filter((p) => p.id !== "default");
      if (writeMatchProfiles([updatedDefault, ...rest], tid)) savedAny = true;
    } else {
      const remoteId = `remote:${entry.id}`;
      const upserted: MatchProfile = {
        ...remoteProfile,
        id: remoteId,
        name: entry.name,
        subCategory: entry.subCategory && entry.subCategory !== "General" ? entry.subCategory : undefined,
        isBuiltIn: true,
      };
      const filtered = existing.filter((p) => p.id !== remoteId);
      if (writeMatchProfiles([...filtered, upserted], tid)) savedAny = true;
    }
  }
  return savedAny;
}

function applyMuhurthaFinderPreset(entry: RemotePresetEntry, data: unknown): boolean {
  if (!isRecord(data)) return false;
  const bhavaRuleVersion = typeof data.bhavaRuleVersion === "number" ? data.bhavaRuleVersion : undefined;

  // Format 1: Single-profile export ("muhurtha-single-profile") -> always lives under "preset" topic
  if (data.type === "muhurtha-single-profile" && isRecord(data.profile) && isRecord(data.conditions)) {
    const sourceEvent = (typeof data.event === "string" ? data.event : "general") as SunriseEvent;
    const rawLabel = typeof data.profile.label === "string" && data.profile.label.trim() ? data.profile.label.trim() : entry.name;
    const subCategory = entry.subCategory && entry.subCategory !== "General" ? entry.subCategory : undefined;
    const remoteProfileId = entry.isDefault
      ? "default"
      : `remote-${entry.id.replace(/[^a-z0-9_-]+/gi, "-")}`;

    const existingProfiles = readEventProfiles("preset");
    const profileMap = new Map(existingProfiles.map((p) => [p.id, p]));
    profileMap.set(remoteProfileId, {
      id: remoteProfileId,
      label: entry.isDefault ? "Default" : rawLabel,
      subCategory,
      sourceEvent,
      isBuiltIn: true,
    });
    writeEventProfiles("preset", Array.from(profileMap.values()));

    const normalized = normalizeFinderOverrides(sourceEvent, data.conditions as FinderConditionOverrides, bhavaRuleVersion);
    return saveFinderOverrides("preset", normalized, remoteProfileId);
  }

  // Format 2: Full settings backup ("muhurtha-finder-settings")
  const conditionsMap = isRecord(data.conditions) ? data.conditions : null;
  const profileConditionsMap = isRecord(data.profileConditions) ? data.profileConditions : null;
  if (!conditionsMap && !profileConditionsMap) return false;

  if (entry.isDefault) {
    // Update default conditions for "general" and "preset" (from general conditions)
    const rawGeneral =
      (profileConditionsMap && isRecord(profileConditionsMap.general) && isRecord(profileConditionsMap.general.default)
        ? profileConditionsMap.general.default
        : conditionsMap?.general) as FinderConditionOverrides | undefined;
    if (!isRecord(rawGeneral)) return false;
    const normalizedGeneral = normalizeFinderOverrides("general", rawGeneral, bhavaRuleVersion);
    const okGen = saveFinderOverrides("general", normalizedGeneral, "default");
    const okPreset = saveFinderOverrides("preset", normalizedGeneral, "default");
    return okGen || okPreset;
  }

  const rawDefault =
    (profileConditionsMap && isRecord(profileConditionsMap.general) && isRecord(profileConditionsMap.general.default)
      ? profileConditionsMap.general.default
      : conditionsMap?.general) as FinderConditionOverrides | undefined;
  if (!isRecord(rawDefault)) return false;

  const remoteId = `remote-${entry.id.replace(/[^a-z0-9_-]+/gi, "-")}`;
  const subCategory = entry.subCategory && entry.subCategory !== "General" ? entry.subCategory : undefined;
  const existingProfiles = readEventProfiles("preset");
  const profileMap = new Map(existingProfiles.map((p) => [p.id, p]));
  profileMap.set(remoteId, { id: remoteId, label: entry.name, subCategory, isBuiltIn: true });
  writeEventProfiles("preset", Array.from(profileMap.values()));

  const normalized = normalizeFinderOverrides("general", rawDefault, bhavaRuleVersion);
  return saveFinderOverrides("preset", normalized, remoteId);
}

function applyJatakaAnalyzerPreset(entry: RemotePresetEntry, data: unknown, sourceUrl?: string): boolean {
  if (!isRecord(data)) return false;

  // Format 1: Single-profile export ("jataka-analyzer-single-profile")
  if (data.type === "jataka-analyzer-single-profile" && isRecord(data.profile) && typeof data.profile.id === "string" && typeof data.profile.label === "string") {
    const topicId = "preset";
    const topicLabel = "Preset";
    const profileId = data.profile.id;
    const rawLabel = data.profile.label.trim();
    const subCategory = entry.subCategory && entry.subCategory !== "General" ? entry.subCategory : undefined;

    const existingTopics = readAnalyzerTopics();
    if (!existingTopics.some((t) => t.id === topicId)) {
      writeAnalyzerTopics([...existingTopics, { id: topicId, label: topicLabel }]);
    }

    const existingProfiles = readAnalyzerProfiles(topicId);
    const profileMap = new Map(existingProfiles.map((p) => [p.id, p]));
    profileMap.set(profileId, {
      id: profileId,
      label: rawLabel,
      subCategory,
      isBuiltIn: true,
      ...(sourceUrl ? { sourceUrl, sourceKind: "github" as const } : {}),
    });
    writeAnalyzerProfiles(topicId, Array.from(profileMap.values()));

    if (isRecord(data.conditions)) {
      const cond = data.conditions as AnalyzerConditionOverrides;
      saveAnalyzerOverrides(
        topicId,
        {
          ...cond,
          bhavaRules: cond.bhavaRules ? normalizeBhavaSelections(cond.bhavaRules) : {},
        },
        profileId,
      );
    }

    if (Array.isArray(data.customRules)) {
      const existingRules = readAnalyzerCustomRules();
      const ruleMap = new Map(existingRules.map((r) => [r.id, r]));
      for (const rule of data.customRules) {
        if (isRecord(rule) && typeof rule.id === "string" && rule.id && typeof rule.name === "string") {
          const typedRule = rule as unknown as FinderCustomRule;
          const events = Array.isArray(typedRule.events) && typedRule.events.length > 0 && !typedRule.events.includes("preset" as SunriseEvent)
            ? [...typedRule.events, "preset" as SunriseEvent]
            : typedRule.events;
          ruleMap.set(rule.id, { ...typedRule, events });
        }
      }
      writeAnalyzerCustomRules(Array.from(ruleMap.values()));
    }

    return true;
  }

  // Format 2: Full backup ("topics", "profilesByTopic", "conditionsByTopicProfile")
  const incomingTopics = Array.isArray(data.topics)
    ? data.topics.filter(
      (t): t is AnalyzerTopic =>
        Boolean(isRecord(t) && typeof t.id === "string" && t.id && typeof t.label === "string" && t.label.trim()),
    )
    : [];
  if (incomingTopics.length === 0) return false;

  const profilesByTopic = isRecord(data.profilesByTopic) ? data.profilesByTopic : {};
  const conditionsByTopicProfile = isRecord(data.conditionsByTopicProfile) ? data.conditionsByTopicProfile : {};

  // Merge topics without removing user-created custom topics
  const existingTopics = readAnalyzerTopics();
  const topicMap = new Map(existingTopics.map((t) => [t.id, t]));
  for (const topic of incomingTopics) {
    topicMap.set(topic.id, topic);
  }
  writeAnalyzerTopics(Array.from(topicMap.values()));

  for (const topic of incomingTopics) {
    const rawTopicProfiles = profilesByTopic[topic.id];
    const incomingProfiles = Array.isArray(rawTopicProfiles)
      ? rawTopicProfiles.filter(
        (p): p is { id: string; label: string; isBuiltIn?: boolean } =>
          Boolean(isRecord(p) && typeof p.id === "string" && p.id && typeof p.label === "string" && p.label.trim()),
      )
      : [];

    const existingProfiles = readAnalyzerProfiles(topic.id);
    const profileMap = new Map(existingProfiles.map((p) => [p.id, p]));
    for (const prof of incomingProfiles) {
      profileMap.set(prof.id, { ...prof, isBuiltIn: true });
    }
    writeAnalyzerProfiles(topic.id, Array.from(profileMap.values()));

    for (const prof of incomingProfiles) {
      const rawCond = conditionsByTopicProfile[`${topic.id}:${prof.id}`];
      if (isRecord(rawCond)) {
        const cond = rawCond as AnalyzerConditionOverrides;
        saveAnalyzerOverrides(
          topic.id,
          {
            ...cond,
            bhavaRules: cond.bhavaRules ? normalizeBhavaSelections(cond.bhavaRules) : {},
          },
          prof.id,
        );
      }
    }
  }

  // Merge custom rules by ID without deleting user-created custom rules
  if (Array.isArray(data.customRules)) {
    const existingRules = readAnalyzerCustomRules();
    const ruleMap = new Map(existingRules.map((r) => [r.id, r]));
    for (const rule of data.customRules) {
      if (isRecord(rule) && typeof rule.id === "string" && rule.id && typeof rule.name === "string") {
        ruleMap.set(rule.id, rule as unknown as FinderCustomRule);
      }
    }
    writeAnalyzerCustomRules(Array.from(ruleMap.values()));
  }

  try {
    const current = JSON.parse(localStorage.getItem(REMOTE_JATAKA_PRESETS_KEY) ?? "[]");
    const list = Array.isArray(current) ? current.filter((p) => p?.id !== entry.id) : [];
    list.push({
      id: entry.id,
      subCategory: entry.subCategory,
      name: entry.name,
      isDefault: Boolean(entry.isDefault),
      hash: entry.hash,
    });
    localStorage.setItem(REMOTE_JATAKA_PRESETS_KEY, JSON.stringify(list));
  } catch { /* ignore */ }

  return true;
}

function applyCaseStudyPack(data: unknown): boolean {
  if (!isCaseStudyPack(data)) return false;
  const existing = readRemoteCaseStudyPacks();
  const next = existing.filter((p) => p.id !== data.id);
  next.push(data);
  writeRemoteCaseStudyPacks(next);
  return true;
}

export async function syncRemotePresets(force = false): Promise<{ updatedCount: number }> {
  if (typeof window === "undefined" || typeof fetch === "undefined") {
    return { updatedCount: 0 };
  }

  let indexUrl = DEFAULT_CONFIG.presetsIndexUrl ?? "";
  try {
    const config = await loadServerConfig();
    if (config.presetsIndexUrl) indexUrl = config.presetsIndexUrl;
  } catch { /* use default */ }
  if (!indexUrl) return { updatedCount: 0 };

  try {
    const res = await fetch(indexUrl, { cache: "no-store" });
    if (!res.ok) return { updatedCount: 0 };
    const index = (await res.json()) as RemotePresetsIndex;
    if (!index || !Array.isArray(index.presets)) return { updatedCount: 0 };

    const hashes = readStoredHashes();
    let updatedCount = 0;
    const activeRemoteJatakaIds = new Map<string, Set<string>>();

    for (const entry of index.presets) {
      if (!entry?.id || !entry.path || !entry.hash) continue;
      if (!force && hashes[entry.id] === entry.hash) {
        if (entry.module === "jataka-analyzer") {
          try {
            const cached = JSON.parse(localStorage.getItem(REMOTE_JATAKA_PRESETS_KEY) ?? "[]");
            const match = Array.isArray(cached) ? cached.find((c) => c?.id === entry.id) : null;
            if (match?.topicId && match?.profileId) {
              if (!activeRemoteJatakaIds.has(match.topicId)) activeRemoteJatakaIds.set(match.topicId, new Set());
              activeRemoteJatakaIds.get(match.topicId)!.add(match.profileId);
            }
          } catch { /* ignore */ }
        }
        continue;
      }

      try {
        const presetUrl = new URL(entry.path, indexUrl).toString();
        const presetRes = await fetch(presetUrl, { cache: "no-store" });
        if (!presetRes.ok) continue;
        const presetJson = await presetRes.json();

        let ok = false;
        if (entry.module === "match-finder") {
          ok = applyMatchFinderPreset(entry, presetJson);
        } else if (entry.module === "muhurtha-finder") {
          ok = applyMuhurthaFinderPreset(entry, presetJson);
        } else if (entry.module === "case-studies") {
          ok = applyCaseStudyPack(presetJson);
        } else if (entry.module === "jataka-analyzer") {
          ok = applyJatakaAnalyzerPreset(entry, presetJson, presetUrl);
          if (ok && isRecord(presetJson) && presetJson.type === "jataka-analyzer-single-profile" && isRecord(presetJson.profile)) {
            const tid = "preset";
            const pid = typeof presetJson.profile.id === "string" ? presetJson.profile.id : "";
            if (pid) {
              if (!activeRemoteJatakaIds.has(tid)) activeRemoteJatakaIds.set(tid, new Set());
              activeRemoteJatakaIds.get(tid)!.add(pid);
              try {
                const cached = JSON.parse(localStorage.getItem(REMOTE_JATAKA_PRESETS_KEY) ?? "[]");
                const list = Array.isArray(cached) ? cached.filter((c) => c?.id !== entry.id) : [];
                list.push({ id: entry.id, topicId: tid, profileId: pid, hash: entry.hash });
                localStorage.setItem(REMOTE_JATAKA_PRESETS_KEY, JSON.stringify(list));
              } catch { /* ignore */ }
            }
          }
        }

        if (ok) {
          hashes[entry.id] = entry.hash;
          updatedCount += 1;
        }
      } catch {
        // Skip failing individual preset and continue syncing others
      }
    }

    // Remove stale built-in/seeded Jataka Analyzer presets when GitHub presets are active for that topic
    for (const [tid, remoteIds] of activeRemoteJatakaIds.entries()) {
      if (remoteIds.size === 0) continue;
      const existing = readAnalyzerProfiles(tid);
      const cleaned = existing.filter((p) => {
        if (remoteIds.has(p.id)) return true;
        const isOldSeeded = p.isBuiltIn || p.id.startsWith("preset-");
        return !isOldSeeded;
      });
      if (cleaned.length !== existing.length) {
        writeAnalyzerProfiles(tid, cleaned);
        updatedCount += 1;
      }
    }

    if (updatedCount > 0) {
      writeStoredHashes(hashes);
      window.dispatchEvent(new CustomEvent(REMOTE_PRESETS_UPDATED_EVENT));
    }
    return { updatedCount };
  } catch {
    return { updatedCount: 0 };
  }
}

export function normalizeGithubRawUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const ghBlob = /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/i.exec(trimmed);
  if (ghBlob) {
    return `https://raw.githubusercontent.com/${ghBlob[1]}/${ghBlob[2]}/${ghBlob[3]}`;
  }
  return trimmed;
}

export async function importJatakaProfileFromUrl(
  rawUrl: string,
  targetTopicId = "preset",
  existingProfileId?: string,
): Promise<{ topicId: string; profileId: string; label: string }> {
  const url = normalizeGithubRawUrl(rawUrl);
  if (!/^https?:\/\//i.test(url)) {
    throw new Error("Please enter a valid http(s) or GitHub raw JSON URL.");
  }

  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to fetch profile (${res.status} ${res.statusText}).`);
  }
  const data: unknown = await res.json();
  if (
    !isRecord(data)
    || (data.type !== "jataka-analyzer-single-profile" && data.type !== "jataka-analyzer-profile")
    || !isRecord(data.profile)
    || typeof data.profile.label !== "string"
    || !data.profile.label.trim()
    || !isRecord(data.conditions)
  ) {
    throw new Error("Invalid Jataka Analyzer profile JSON at that URL.");
  }

  const incomingRules = Array.isArray(data.customRules)
    ? (data.customRules as FinderCustomRule[]).filter((r) => r && typeof r.id === "string")
    : [];
  if (incomingRules.length > 0 && !isCustomRuleList(incomingRules)) {
    throw new Error("Profile contains invalid or unsupported custom rules.");
  }

  const topicId = targetTopicId || "preset";
  const existingTopics = readAnalyzerTopics();
  if (!existingTopics.some((t) => t.id === topicId)) {
    writeAnalyzerTopics([...existingTopics, { id: topicId, label: topicId === "preset" ? "Preset" : topicId }]);
  }

  const existingProfiles = readAnalyzerProfiles(topicId);
  const byUrl = existingProfiles.find((p) => p.sourceUrl === url);
  const rawLabel = data.profile.label.trim();
  const profileId =
    existingProfileId
    ?? byUrl?.id
    ?? (typeof data.profile.id === "string" && data.profile.id.trim()
      ? `gh-${data.profile.id.trim()}`
      : `gh-${Date.now()}`);

  const nextProfile = {
    id: profileId,
    label: rawLabel,
    sourceUrl: url,
    sourceKind: "github" as const,
  };

  const updatedProfiles = existingProfiles.some((p) => p.id === profileId)
    ? existingProfiles.map((p) => (p.id === profileId ? { ...p, ...nextProfile } : p))
    : [...existingProfiles, nextProfile];
  writeAnalyzerProfiles(topicId, updatedProfiles);

  const cond = data.conditions as AnalyzerConditionOverrides;
  saveAnalyzerOverrides(
    topicId,
    {
      ...cond,
      bhavaRules: cond.bhavaRules ? normalizeBhavaSelections(cond.bhavaRules) : {},
    },
    profileId,
  );

  if (incomingRules.length > 0) {
    const existingRules = readAnalyzerCustomRules();
    const ruleMap = new Map(existingRules.map((r) => [r.id, r]));
    for (const r of incomingRules) {
      const events = Array.isArray(r.events) && r.events.length > 0 && !r.events.includes(topicId as SunriseEvent)
        ? [...r.events, topicId as SunriseEvent]
        : r.events.length === 0
          ? [topicId as SunriseEvent]
          : r.events;
      ruleMap.set(r.id, { ...r, events });
    }
    writeAnalyzerCustomRules(Array.from(ruleMap.values()));
  }

  window.dispatchEvent(new CustomEvent(REMOTE_PRESETS_UPDATED_EVENT));
  return { topicId, profileId, label: rawLabel };
}

export async function syncAllGithubProfiles(topicIds: string[] = ["preset", "general"]): Promise<{ updatedCount: number }> {
  let updatedCount = 0;
  const remoteRes = await syncRemotePresets(true);
  updatedCount += remoteRes.updatedCount;

  for (const tid of topicIds) {
    const profiles = readAnalyzerProfiles(tid);
    for (const p of profiles) {
      if (!p.sourceUrl) continue;
      try {
        await importJatakaProfileFromUrl(p.sourceUrl, tid, p.id);
        updatedCount += 1;
      } catch {
        // Keep existing cached profile if offline or one URL fails
      }
    }
  }
  return { updatedCount };
}
