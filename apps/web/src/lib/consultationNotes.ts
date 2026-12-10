import { writeMirroredStorage } from "./indexedDbStore";

export type PredictionOutcome = "pending" | "accurate" | "partial" | "missed";

export interface ConsultationNote {
  id: string;
  profileId: string;
  date: string; // YYYY-MM-DD
  topic: string;
  note: string;
  prediction?: string;
  outcome: PredictionOutcome;
  createdAt: number;
}

const STORAGE_KEY = "ejataka-consultation-notes-v1";
const PRIVACY_MODE_KEY = "ejataka-privacy-mode";
export const PRIVACY_MODE_EVENT = "ejataka-privacy-mode-changed";

function readAllNotes(): ConsultationNote[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAllNotes(notes: ConsultationNote[]): void {
  writeMirroredStorage(STORAGE_KEY, JSON.stringify(notes));
}

export function readConsultationNotes(profileId: string): ConsultationNote[] {
  return readAllNotes()
    .filter((n) => n.profileId === profileId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

export function getConsultationCountMap(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const n of readAllNotes()) {
    counts[n.profileId] = (counts[n.profileId] || 0) + 1;
  }
  return counts;
}

export function addConsultationNote(
  entry: Omit<ConsultationNote, "id" | "createdAt">,
): ConsultationNote {
  const newNote: ConsultationNote = {
    ...entry,
    id: `cn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
  };
  const all = readAllNotes();
  all.unshift(newNote);
  writeAllNotes(all);
  return newNote;
}

export function updateConsultationOutcome(id: string, outcome: PredictionOutcome): void {
  const all = readAllNotes().map((n) => (n.id === id ? { ...n, outcome } : n));
  writeAllNotes(all);
}

export function deleteConsultationNote(id: string): void {
  const all = readAllNotes().filter((n) => n.id !== id);
  writeAllNotes(all);
}

export function readPrivacyMode(): boolean {
  try {
    return localStorage.getItem(PRIVACY_MODE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writePrivacyMode(enabled: boolean): void {
  try {
    localStorage.setItem(PRIVACY_MODE_KEY, enabled ? "1" : "0");
    window.dispatchEvent(new CustomEvent(PRIVACY_MODE_EVENT, { detail: enabled }));
  } catch {
    // ignore
  }
}
