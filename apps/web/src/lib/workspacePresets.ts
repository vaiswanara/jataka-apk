import type { AppPageId } from "../components/Sidebar";
import { writeMirroredStorage } from "./indexedDbStore";

export interface WorkspacePreset {
  id: string;
  name: string;
  subtitle: string;
  icon: string;
  page: AppPageId;
  splitPage?: AppPageId | null;
  analyzerChart?: number | "transit";
  analyzerTopicHint?: string;
  isBuiltIn?: boolean;
}

const CUSTOM_PRESETS_KEY = "ejataka-workspace-presets-v1";
const PENDING_PRESET_KEY = "ejataka-pending-workspace-preset";
export const WORKSPACE_PRESET_EVENT = "ejataka-apply-workspace-preset";

export const BUILTIN_WORKSPACE_PRESETS: WorkspacePreset[] = [
  {
    id: "preset:career",
    name: "Career Workspace",
    subtitle: "Jataka Analyzer (D10 Dashamsha) + Jataka Split",
    icon: "💼",
    page: "jataka-analyzer",
    splitPage: "jataka",
    analyzerChart: 10,
    analyzerTopicHint: "career",
    isBuiltIn: true,
  },
  {
    id: "preset:marriage",
    name: "Marriage Workspace",
    subtitle: "Jataka Analyzer (D9 Navamsha) + Match Finder Split",
    icon: "💍",
    page: "jataka-analyzer",
    splitPage: "match-finder",
    analyzerChart: 9,
    analyzerTopicHint: "marriage",
    isBuiltIn: true,
  },
  {
    id: "preset:gochara",
    name: "Gochara Workspace",
    subtitle: "Jataka Analyzer (T1 Transit) + Dasha Gochara Lab Split",
    icon: "🪐",
    page: "jataka-analyzer",
    splitPage: "dasha-gochara-lab",
    analyzerChart: "transit",
    analyzerTopicHint: "gochara",
    isBuiltIn: true,
  },
  {
    id: "preset:prashna-panchanga",
    name: "Prashna Workspace",
    subtitle: "Side-by-side Prashna Oracle & Daily Panchanga",
    icon: "🔮",
    page: "prashna",
    splitPage: "panchanga",
    isBuiltIn: true,
  },
  {
    id: "preset:kundali-analyzer",
    name: "Full Kundali Analyzer Workspace",
    subtitle: "Jataka Chart (D1–D60) + Jataka Analyzer Split",
    icon: "📜",
    page: "jataka",
    splitPage: "jataka-analyzer",
    analyzerChart: 1,
    isBuiltIn: true,
  },
];

export function readCustomWorkspacePresets(): WorkspacePreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getAllWorkspacePresets(): WorkspacePreset[] {
  return [...BUILTIN_WORKSPACE_PRESETS, ...readCustomWorkspacePresets()];
}

export function saveCustomWorkspacePreset(
  preset: Omit<WorkspacePreset, "id" | "isBuiltIn">,
): WorkspacePreset {
  const created: WorkspacePreset = {
    ...preset,
    id: `custom:${Date.now()}`,
    isBuiltIn: false,
  };
  const next = [...readCustomWorkspacePresets(), created];
  writeMirroredStorage(CUSTOM_PRESETS_KEY, JSON.stringify(next));
  return created;
}

export function deleteCustomWorkspacePreset(id: string): void {
  const next = readCustomWorkspacePresets().filter((p) => p.id !== id);
  writeMirroredStorage(CUSTOM_PRESETS_KEY, JSON.stringify(next));
}

export function stashPendingWorkspacePreset(preset: WorkspacePreset): void {
  try {
    sessionStorage.setItem(PENDING_PRESET_KEY, JSON.stringify(preset));
  } catch {
    // ignore
  }
  window.dispatchEvent(new CustomEvent(WORKSPACE_PRESET_EVENT, { detail: preset }));
}

export function consumePendingWorkspacePreset(): WorkspacePreset | null {
  try {
    const raw = sessionStorage.getItem(PENDING_PRESET_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_PRESET_KEY);
    return JSON.parse(raw) as WorkspacePreset;
  } catch {
    return null;
  }
}
