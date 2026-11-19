// ---------------------------------------------------------------------------
// e-Jataka 1.0 - Remote Broadcast & Student Message Service
// 100% Client-Side with LocalStorage persistence & offline-safe fallback
// ---------------------------------------------------------------------------

export interface BroadcastMessage {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  message: string;
  author?: string;
  priority?: "normal" | "important" | "urgent";
  link?: string;
  linkText?: string;
  endDate?: string; // YYYY-MM-DD (auto-expiry)
  read?: boolean;
  receivedAt?: number;
}

export const MESSAGES_STORAGE_KEY = "ejataka-messages";
export const DISMISSED_POPUPS_KEY = "ejataka-dismissed-popups";
export const FEED_URL_STORAGE_KEY = "ejataka-messages-feed-url";
export const MESSAGES_CHANGED_EVENT = "ejataka-messages-changed";

// Master Broadcast URL hosted on your central cPanel domain.
// Because CORS is enabled on vaiswanara.com (.htaccess), apps running on Cloudflare Pages,
// GitHub Pages, and mobile devices can all pull from this single central feed!
export const MASTER_BROADCAST_FEED_URL = "https://vaiswanara.com/jataka/broadcast.json";
export const DEFAULT_MESSAGES_FEED_URL = MASTER_BROADCAST_FEED_URL;

/**
 * Normalizes broadcast feed URLs:
 * Converts GitHub Gist web URLs (https://gist.github.com/user/id) to raw CORS-enabled URLs
 * (https://gist.githubusercontent.com/user/id/raw).
 */
export function normalizeBroadcastFeedUrl(url: string): string {
  if (!url) return DEFAULT_MESSAGES_FEED_URL;
  const trimmed = url.trim();
  if (!trimmed) return DEFAULT_MESSAGES_FEED_URL;

  // Convert gist.github.com/user/id -> gist.githubusercontent.com/user/id/raw
  const gistMatch = trimmed.match(
    /^https?:\/\/gist\.github\.com\/([^/]+)\/([a-f0-9]+)(?:\/raw)?(?:\/.*)?$/i
  );
  if (gistMatch) {
    return `https://gist.githubusercontent.com/${gistMatch[1]}/${gistMatch[2]}/raw`;
  }

  // Convert github.com/user/repo/blob/... -> raw.githubusercontent.com/user/repo/...
  const ghBlobMatch = trimmed.match(
    /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/i
  );
  if (ghBlobMatch) {
    return `https://raw.githubusercontent.com/${ghBlobMatch[1]}/${ghBlobMatch[2]}/${ghBlobMatch[3]}/${ghBlobMatch[4]}`;
  }

  return trimmed;
}

export function isMessageExpired(msg: BroadcastMessage): boolean {
  if (!msg.endDate) return false;
  try {
    const today = new Date().toISOString().slice(0, 10);
    return today > msg.endDate;
  } catch {
    return false;
  }
}

export function getMessagesFeedUrl(): string {
  try {
    const custom = localStorage.getItem(FEED_URL_STORAGE_KEY);
    if (custom && custom.trim().length > 0) {
      return normalizeBroadcastFeedUrl(custom);
    }
  } catch {}
  return DEFAULT_MESSAGES_FEED_URL;
}

export function setMessagesFeedUrl(url: string): void {
  try {
    const normalized = normalizeBroadcastFeedUrl(url);
    localStorage.setItem(FEED_URL_STORAGE_KEY, normalized);
  } catch {}
}

export function readStoredMessages(): BroadcastMessage[] {
  try {
    const raw = localStorage.getItem(MESSAGES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is BroadcastMessage =>
        m && typeof m.id === "string" && typeof m.title === "string" && typeof m.message === "string"
    );
  } catch {
    return [];
  }
}

export function saveStoredMessages(messages: BroadcastMessage[]): void {
  try {
    localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(messages));
    notifyMessagesChanged();
  } catch {}
}

export function getUnreadMessagesCount(): number {
  const list = readStoredMessages();
  return list.filter((m) => !m.read).length;
}

export function markMessageAsRead(id: string, read = true): void {
  const current = readStoredMessages();
  const updated = current.map((m) => (m.id === id ? { ...m, read } : m));
  saveStoredMessages(updated);
}

export function markAllMessagesAsRead(): void {
  const current = readStoredMessages();
  const updated = current.map((m) => ({ ...m, read: true }));
  saveStoredMessages(updated);
}

export function deleteMessage(id: string): void {
  const current = readStoredMessages();
  const filtered = current.filter((m) => m.id !== id);
  saveStoredMessages(filtered);
}

export function clearAllMessages(): void {
  saveStoredMessages([]);
}

export function getDismissedPopups(): string[] {
  try {
    const raw = localStorage.getItem(DISMISSED_POPUPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function markPopupDismissed(id: string): void {
  try {
    const current = getDismissedPopups();
    if (!current.includes(id)) {
      current.push(id);
      localStorage.setItem(DISMISSED_POPUPS_KEY, JSON.stringify(current));
    }
  } catch {}
}

export function notifyMessagesChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(MESSAGES_CHANGED_EVENT));
  }
}

/**
 * Fetches remote broadcast messages when online.
 * Merges with local storage.
 * Identifies any new message that hasn't been dismissed yet to show as a popup.
 */
export async function syncBroadcastMessages(): Promise<{
  newCount: number;
  popupMessage: BroadcastMessage | null;
}> {
  // If not online, return current state silently without network attempts
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { newCount: 0, popupMessage: null };
  }

  const primaryUrl = getMessagesFeedUrl();
  let incoming: unknown = null;

  try {
    const res = await fetch(primaryUrl, { cache: "no-store" });
    if (res.ok) {
      incoming = await res.json();
    }
  } catch {
    // If primary fails (or offline/unreachable), try local fallback ./broadcast.json
    try {
      const fallbackRes = await fetch("./broadcast.json", { cache: "no-store" });
      if (fallbackRes.ok) {
        incoming = await fallbackRes.json();
      }
    } catch {}
  }

  if (!Array.isArray(incoming)) {
    return { newCount: 0, popupMessage: null };
  }

  const validIncoming: BroadcastMessage[] = incoming.filter(
    (item): item is BroadcastMessage =>
      item &&
      typeof item.id === "string" &&
      typeof item.title === "string" &&
      typeof item.message === "string"
  );

  const existing = readStoredMessages();
  const existingMap = new Map<string, BroadcastMessage>();
  existing.forEach((m) => existingMap.set(m.id, m));

  const dismissedIds = getDismissedPopups();
  let newCount = 0;
  let candidatePopup: BroadcastMessage | null = null;

  validIncoming.forEach((msg) => {
    if (!existingMap.has(msg.id)) {
      // It's a brand new message
      newCount++;
      const prepared: BroadcastMessage = {
        ...msg,
        read: false,
        receivedAt: Date.now(),
      };
      existingMap.set(msg.id, prepared);

      if (!dismissedIds.includes(msg.id) && !candidatePopup && !isMessageExpired(prepared)) {
        candidatePopup = prepared;
      }
    } else {
      // Preserve read status but update any changed message content
      const old = existingMap.get(msg.id)!;
      existingMap.set(msg.id, {
        ...msg,
        read: old.read ?? false,
        receivedAt: old.receivedAt || Date.now(),
      });
    }
  });

  const merged = Array.from(existingMap.values()).sort(
    (a, b) => (b.receivedAt || 0) - (a.receivedAt || 0)
  );

  saveStoredMessages(merged);

  return { newCount, popupMessage: candidatePopup };
}
