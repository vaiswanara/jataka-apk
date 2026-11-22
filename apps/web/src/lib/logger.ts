/**
 * e-Jataka 1.0 - User Activity & Diagnostic Logging System
 * Stores user activities, warnings, and errors in device local storage.
 * Automatically cleans up old logs (retention: 7 days, max: 500 entries).
 */

import { APP_DISPLAY_NAME } from "./appVersion";

export type LogLevel = "activity" | "info" | "warn" | "error";

export interface UserLogEntry {
  id: string;
  timestamp: string; // Human-readable local ISO format e.g. "2026-11-20 07:35:12"
  timeMs: number;    // Epoch ms for age filtering
  level: LogLevel;
  category: string;  // e.g. "Navigation", "Jataka", "Transit", "Profiles", "Backup", "System"
  message: string;
  details?: string;
}

const STORAGE_KEY = "ejataka_user_logs";
const MAX_LOG_ENTRIES = 500;
const MAX_RETENTION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds
const EVENT_NAME = "ejataka:logs_changed";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function formatReadableTime(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  const seconds = pad(d.getSeconds());
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

function notifySubscribers(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  }
}

/**
 * Reads logs from localStorage, automatically pruning entries older than 7 days
 * and keeping at most MAX_LOG_ENTRIES.
 */
export function getStoredLogs(): UserLogEntry[] {
  if (typeof window === "undefined" || !window.localStorage) return [];

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const entries: UserLogEntry[] = JSON.parse(raw);
    if (!Array.isArray(entries)) return [];

    const cutoff = Date.now() - MAX_RETENTION_MS;
    // Keep entries younger than 7 days
    let filtered = entries.filter((entry) => entry.timeMs >= cutoff);

    // Limit to latest MAX_LOG_ENTRIES
    if (filtered.length > MAX_LOG_ENTRIES) {
      filtered = filtered.slice(filtered.length - MAX_LOG_ENTRIES);
    }

    // If pruned, persist cleaned version
    if (filtered.length !== entries.length) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
      } catch {}
    }

    return filtered;
  } catch {
    return [];
  }
}

/**
 * Appends a new log entry to localStorage and triggers cleanup of old entries.
 */
export function addLog(
  level: LogLevel,
  category: string,
  message: string,
  details?: unknown
): void {
  if (typeof window === "undefined" || !window.localStorage) return;

  try {
    const now = new Date();
    const timeMs = now.getTime();
    const cutoff = timeMs - MAX_RETENTION_MS;

    const currentLogs = getStoredLogs();

    let detailsStr: string | undefined;
    if (details !== undefined && details !== null) {
      if (details instanceof Error) {
        detailsStr = details.stack || details.message;
      } else if (typeof details === "object") {
        try {
          detailsStr = JSON.stringify(details, null, 2);
        } catch {
          detailsStr = String(details);
        }
      } else {
        detailsStr = String(details);
      }
    }

    const newEntry: UserLogEntry = {
      id: `${timeMs}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: formatReadableTime(now),
      timeMs,
      level,
      category: category.trim() || "General",
      message: message.trim(),
      details: detailsStr,
    };

    // Filter by age and append
    const updated = currentLogs
      .filter((e) => e.timeMs >= cutoff)
      .concat(newEntry);

    // Cap at maximum entries
    const capped = updated.length > MAX_LOG_ENTRIES
      ? updated.slice(updated.length - MAX_LOG_ENTRIES)
      : updated;

    localStorage.setItem(STORAGE_KEY, JSON.stringify(capped));
    notifySubscribers();
  } catch (err) {
    console.warn("Failed to write to ejataka_user_logs:", err);
  }
}

/**
 * Clears all user logs from device storage.
 */
export function clearLogs(): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    localStorage.removeItem(STORAGE_KEY);
    notifySubscribers();
  } catch {}
}

/**
 * Formats all recorded logs into a clean, readable text document.
 */
export function exportLogsAsText(): string {
  const logs = getStoredLogs();
  const header = [
    "================================================================================",
    `${APP_DISPLAY_NAME} — User Activity & System Diagnostic Logs`,
    `Generated at: ${formatReadableTime()}`,
    `Total Entries: ${logs.length}`,
    `Device User-Agent: ${typeof navigator !== "undefined" ? navigator.userAgent : "Unknown"}`,
    "Retention: Automatically keeps latest 500 entries (within 7 days)",
    "================================================================================",
    "",
  ].join("\n");

  if (logs.length === 0) {
    return header + "No logs recorded yet.\n";
  }

  const lines = logs.map((log) => {
    const levelTag = `[${log.level.toUpperCase()}]`.padEnd(10, " ");
    const categoryTag = `[${log.category}]`.padEnd(14, " ");
    let line = `${log.timestamp}  ${levelTag} ${categoryTag} ${log.message}`;
    if (log.details) {
      line += `\n    Details: ${log.details.replace(/\n/g, "\n    ")}`;
    }
    return line;
  });

  return header + lines.join("\n") + "\n";
}

/**
 * Downloads all logs as a `.txt` file.
 */
export function downloadLogsFile(): void {
  const text = exportLogsAsText();
  const dateStr = formatReadableTime().replace(/[: ]/g, "-");
  const fileName = `ejataka-logs-${dateStr}.txt`;

  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Copies the formatted logs to the clipboard.
 */
export async function copyLogsToClipboard(): Promise<boolean> {
  const text = exportLogsAsText();
  if (typeof navigator !== "undefined" && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }

  // Fallback for older browsers
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const success = document.execCommand("copy");
    document.body.removeChild(textarea);
    return success;
  } catch {
    return false;
  }
}

/**
 * Subscribes a listener to log changes for reactive UI updates.
 */
export function subscribeToLogs(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handler = () => listener();
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}

// Global logger helper facade
export const logger = {
  activity: (category: string, message: string, details?: unknown) =>
    addLog("activity", category, message, details),
  info: (category: string, message: string, details?: unknown) =>
    addLog("info", category, message, details),
  warn: (category: string, message: string, details?: unknown) =>
    addLog("warn", category, message, details),
  error: (category: string, message: string, details?: unknown) =>
    addLog("error", category, message, details),
  getLogs: getStoredLogs,
  clearLogs,
  exportAsText: exportLogsAsText,
  downloadLogsFile,
  copyLogsToClipboard,
  subscribe: subscribeToLogs,
};

// Automatically capture global unhandled errors & promise rejections
if (typeof window !== "undefined") {
  window.addEventListener("error", (event) => {
    const loc = event.filename ? ` (${event.filename}:${event.lineno})` : "";
    addLog("error", "System", `${event.message}${loc}`);
  });

  window.addEventListener("unhandledrejection", (event) => {
    const msg = event.reason instanceof Error
      ? event.reason.message
      : String(event.reason || "Unhandled Promise Rejection");
    addLog("error", "System", `Unhandled Promise: ${msg}`, event.reason);
  });
}
