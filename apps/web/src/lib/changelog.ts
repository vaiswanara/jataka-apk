import rawChangelog from "virtual:changelog";

export type ChangelogCategory = "Added" | "Modified" | "Fixed" | "Other";

export interface ChangelogEntry {
  id: string;
  time: string;
  category: ChangelogCategory;
  title: string;
  summary: string;
}

export interface ChangelogDayGroup {
  date: string;
  displayDate: string;
  entries: ChangelogEntry[];
}

const WHATS_NEW_SEEN_KEY = "ejataka-whats-new-seen";
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatHeadingDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || !month || !day) return isoDate;
  return `${day} ${SHORT_MONTHS[month - 1] ?? parts[1]} ${year}`;
}

export function parseChangelogMarkdown(markdown: string): ChangelogDayGroup[] {
  const groups: ChangelogDayGroup[] = [];
  let currentGroup: ChangelogDayGroup | null = null;
  let currentEntry: ChangelogEntry | null = null;

  const lines = markdown.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();

    const dateMatch = /^##\s+(\d{4}-\d{2}-\d{2})\s*$/.exec(line);
    if (dateMatch) {
      currentEntry = null;
      const date = dateMatch[1];
      currentGroup = {
        date,
        displayDate: formatHeadingDate(date),
        entries: [],
      };
      groups.push(currentGroup);
      continue;
    }

    if (!currentGroup) continue;

    const entryMatch = /^###\s+(.+?)\s+[—-]\s+\[(Added|Modified|Fixed)\]\s+(.+)$/.exec(line);
    if (entryMatch) {
      const time = entryMatch[1].trim();
      const category = entryMatch[2] as ChangelogCategory;
      const title = entryMatch[3].replace(/`/g, "").trim();
      currentEntry = {
        id: `${currentGroup.date}-${time}-${currentGroup.entries.length}`,
        time,
        category,
        title,
        summary: "",
      };
      currentGroup.entries.push(currentEntry);
      continue;
    }

    const fallbackEntryMatch = /^###\s+(.+)$/.exec(line);
    if (fallbackEntryMatch) {
      const heading = fallbackEntryMatch[1].replace(/`/g, "").trim();
      currentEntry = {
        id: `${currentGroup.date}-${currentGroup.entries.length}`,
        time: "",
        category: "Other",
        title: heading,
        summary: "",
      };
      currentGroup.entries.push(currentEntry);
      continue;
    }

    if (!currentEntry) continue;

    // Exclude internal file paths so students only see relevant feature/fix details.
    if (/^-\s+\*\*Files?:\*\*/i.test(line)) {
      continue;
    }

    const changeMatch = /^-\s+\*\*Change:\*\*\s*(.+)$/.exec(line);
    if (changeMatch) {
      const cleaned = changeMatch[1].replace(/`/g, "").trim();
      currentEntry.summary = currentEntry.summary
        ? `${currentEntry.summary} ${cleaned}`
        : cleaned;
    }
  }

  return groups.filter((group) => group.entries.length > 0);
}

let cachedGroups: ChangelogDayGroup[] | null = null;

export function getChangelogGroups(): ChangelogDayGroup[] {
  if (!cachedGroups) {
    cachedGroups = parseChangelogMarkdown(rawChangelog);
  }
  return cachedGroups;
}

export function getLatestChangelogId(): string {
  const groups = getChangelogGroups();
  const firstGroup = groups[0];
  const firstEntry = firstGroup?.entries[0];
  if (!firstGroup || !firstEntry) return "";
  return `${firstGroup.date} ${firstEntry.time}`.trim();
}

export function hasUnreadChangelog(): boolean {
  const latestId = getLatestChangelogId();
  if (!latestId) return false;
  try {
    return localStorage.getItem(WHATS_NEW_SEEN_KEY) !== latestId;
  } catch {
    return false;
  }
}

export function markChangelogSeen(): void {
  const latestId = getLatestChangelogId();
  if (!latestId) return;
  try {
    localStorage.setItem(WHATS_NEW_SEEN_KEY, latestId);
  } catch {}
}
