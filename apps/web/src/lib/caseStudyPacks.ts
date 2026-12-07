import type { BacktestEvent } from "./eventBacktester";
import type { BirthProfile } from "./profiles";

export interface CaseStudyPack {
  type: "case-study-pack";
  id: string;
  title: string;
  category: string;
  description: string;
  studyNotes: string;
  tags?: string[];
  profile: BirthProfile;
  events: BacktestEvent[];
}

export const REMOTE_CASE_STUDIES_KEY = "ejataka-remote-case-studies";
export const CUSTOM_CASE_STUDIES_KEY = "ejataka-custom-case-studies";
export const CASE_STUDIES_UPDATED_EVENT = "ejataka-case-studies-updated";

export const BUILTIN_CASE_STUDY_PACKS: ReadonlyArray<CaseStudyPack> = [
  {
    type: "case-study-pack",
    id: "case-career-marriage-01",
    title: "Career & Marriage Timing · Sample Native 01",
    category: "Career & Marriage",
    description:
      "Study how 10th-lord Dasha, Double Transit on the 7th house, and high Guru SAV bindus align with career and marriage milestones.",
    studyNotes:
      "Compare the Career Milestone (age 24) and Marriage (age 27) in the Comparison Table. Observe the active Antardasha lord's connection to H10 and H7, along with Guru Balam from Janma Rashi and SAV bindus in the transit Rashis.",
    tags: ["Career", "Marriage", "Double Transit", "SAV"],
    profile: {
      id: "case-study-native-01",
      name: "Case Study 01 · Sample Native",
      gender: "M",
      date: "1988-05-14",
      time: "08:45",
      cityKey: "bengaluru",
    },
    events: [
      {
        id: "cs1-edu",
        category: "education",
        title: "Post-Graduation Completion",
        date: "2010-06-15",
        time: "11:00",
        note: "Check 4th/5th/9th lord Dasha and Jupiter transit.",
      },
      {
        id: "cs1-career",
        category: "career",
        title: "First Major Career Role",
        date: "2012-08-20",
        time: "09:30",
        note: "Inspect 10th lord Dasha and Saturn transit from Janma Rashi & Lagna.",
      },
      {
        id: "cs1-marriage",
        category: "marriage",
        title: "Marriage",
        date: "2015-11-26",
        time: "10:15",
        note: "Check 7th lord / Venus connection, Double Transit on 7th, and Guru Balam.",
      },
    ],
  },
  {
    type: "case-study-pack",
    id: "case-health-recovery-02",
    title: "Health Challenge & Recovery · Sample Native 02",
    category: "Health & Recovery",
    description:
      "Contrast an Illness onset date against a Recovery date to see Dasha Sandhi, Shani transit, and Tarabalam shifts.",
    studyNotes:
      "Compare the Illness onset and Recovery dates side-by-side. Notice how Antardasha changes, Shani transit (Sade Sati / Ashtama Shani), and Tarabalam (Shubha vs Ashubha) differentiate the two moments.",
    tags: ["Illness", "Recovery", "Dasha Sandhi", "Tarabalam"],
    profile: {
      id: "case-study-native-02",
      name: "Case Study 02 · Sample Native",
      gender: "F",
      date: "1984-11-08",
      time: "14:20",
      cityKey: "hyderabad",
    },
    events: [
      {
        id: "cs2-illness",
        category: "illness",
        title: "Health Challenge Onset",
        date: "2018-04-12",
        time: "12:00",
        note: "Check 6th/8th/12th lord link, Dasha Sandhi, and Shani transit.",
      },
      {
        id: "cs2-recovery",
        category: "recovery",
        title: "Full Recovery & Stability",
        date: "2019-09-18",
        time: "09:00",
        note: "Observe Antardasha shift, Guru Balam, and higher SAV bindus.",
      },
    ],
  },
];

export function isCaseStudyPack(value: unknown): value is CaseStudyPack {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  const profile = obj.profile as Record<string, unknown> | undefined;
  return (
    obj.type === "case-study-pack" &&
    typeof obj.id === "string" &&
    typeof obj.title === "string" &&
    Boolean(profile && typeof profile.id === "string" && typeof profile.date === "string") &&
    Array.isArray(obj.events)
  );
}

export function readRemoteCaseStudyPacks(): CaseStudyPack[] {
  try {
    const raw = JSON.parse(localStorage.getItem(REMOTE_CASE_STUDIES_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter(isCaseStudyPack);
  } catch {
    return [];
  }
}

export function writeRemoteCaseStudyPacks(packs: CaseStudyPack[]): void {
  try {
    localStorage.setItem(REMOTE_CASE_STUDIES_KEY, JSON.stringify(packs));
  } catch {
    // Ignore storage quota errors
  }
}

export function readCustomCaseStudyPacks(): CaseStudyPack[] {
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_CASE_STUDIES_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter(isCaseStudyPack);
  } catch {
    return [];
  }
}

export function saveCustomCaseStudyPack(pack: CaseStudyPack): void {
  const existing = readCustomCaseStudyPacks().filter((p) => p.id !== pack.id);
  existing.unshift(pack);
  try {
    localStorage.setItem(CUSTOM_CASE_STUDIES_KEY, JSON.stringify(existing));
    window.dispatchEvent(new CustomEvent(CASE_STUDIES_UPDATED_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function deleteCustomCaseStudyPack(packId: string): void {
  const next = readCustomCaseStudyPacks().filter((p) => p.id !== packId);
  try {
    localStorage.setItem(CUSTOM_CASE_STUDIES_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(CASE_STUDIES_UPDATED_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function getAllCaseStudyPacks(): CaseStudyPack[] {
  const remote = readRemoteCaseStudyPacks();
  const custom = readCustomCaseStudyPacks();
  const byId = new Map<string, CaseStudyPack>();
  for (const pack of BUILTIN_CASE_STUDY_PACKS) {
    byId.set(pack.id, pack);
  }
  for (const pack of remote) {
    byId.set(pack.id, pack);
  }
  for (const pack of custom) {
    byId.set(pack.id, pack);
  }
  return Array.from(byId.values());
}
