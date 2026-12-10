// ---------------------------------------------------------------------------
// e-Jataka - Zero-Server Google Drive (appDataFolder) Cloud Sync Service
// 100% Client-Side: Uses Google Identity Services (GIS) + Drive REST API v3
// Data is stored privately in the user's own Google Drive hidden appDataFolder.
// ---------------------------------------------------------------------------

import {
  applyMasterBackupPayload,
  buildMasterBackupPayload,
  getLocalDataModifiedAt,
  markLocalDataModified,
} from "./masterBackup";
import { MATRIMONY_BOOKS_CHANGE_EVENT } from "./matrimonyBook";
import { PROFILES_CHANGE_EVENT, readBirthProfiles } from "./profiles";

const GDRIVE_CLIENT_ID_KEY = "ejataka-gdrive-client-id";
const GDRIVE_CONNECTED_KEY = "ejataka-gdrive-connected";
const GDRIVE_EMAIL_KEY = "ejataka-gdrive-email";
const GDRIVE_LAST_SYNC_KEY = "ejataka-gdrive-last-synced-at";
const GDRIVE_AUTO_SYNC_KEY = "ejataka-gdrive-auto-sync";
const GDRIVE_FILE_ID_KEY = "ejataka-gdrive-file-id";
const GDRIVE_TOKEN_KEY = "ejataka-gdrive-token";
const GDRIVE_TOKEN_EXP_KEY = "ejataka-gdrive-token-exp";

export const CLOUD_SYNC_CHANGE_EVENT = "ejataka-cloud-sync-changed";
const SYNC_FILE_NAME = "ejataka-master-sync.json";
const DRIVE_SCOPES = [
  "https://www.googleapis.com/auth/drive.appdata",
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ");

export type CloudSyncState =
  | "disconnected"
  | "idle"
  | "syncing"
  | "needs-reauth"
  | "offline"
  | "error";

export interface CloudSyncStatus {
  state: CloudSyncState;
  connected: boolean;
  email: string;
  clientId: string;
  autoSync: boolean;
  lastSyncedAt: number | null;
  lastError: string | null;
  profilesCount: number;
}

export interface SyncExecutionResult {
  ok: boolean;
  message: string;
  profilesCount: number;
  lastSyncedAt?: number;
  needsReauth?: boolean;
}

interface TokenClientResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    hint?: string;
    prompt?: string;
    callback: (resp: TokenClientResponse) => void;
    error_callback?: (err: { type?: string; message?: string }) => void;
  }) => {
    requestAccessToken: (overrideConfig?: { prompt?: string; hint?: string }) => void;
  };
  revoke?: (token: string, done?: () => void) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

let memoryAccessToken: string | null = null;
let memoryTokenExpiresAt = 0;
let gisLoadPromise: Promise<void> | null = null;
let inFlightSync: Promise<SyncExecutionResult> | null = null;
let currentState: CloudSyncState = "disconnected";
let currentError: string | null = null;
let autoSyncInitialized = false;
let suppressNextAutoSyncUntil = 0;

const DEFAULT_GOOGLE_CLIENT_ID =
  "40696538208-tland4jg7uije6t2phs3h0rqh5qgsbmf.apps.googleusercontent.com";

export function getGoogleClientId(): string {
  try {
    const custom = localStorage.getItem(GDRIVE_CLIENT_ID_KEY)?.trim();
    if (custom) return custom;
  } catch { }
  const envId = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_GOOGLE_CLIENT_ID;
  return envId?.trim() || DEFAULT_GOOGLE_CLIENT_ID;
}

export function setGoogleClientId(clientId: string): void {
  try {
    const trimmed = clientId.trim();
    if (trimmed) {
      localStorage.setItem(GDRIVE_CLIENT_ID_KEY, trimmed);
    } else {
      localStorage.removeItem(GDRIVE_CLIENT_ID_KEY);
    }
    notifyCloudSyncChanged();
  } catch { }
}

export function isGoogleDriveConnected(): boolean {
  try {
    return localStorage.getItem(GDRIVE_CONNECTED_KEY) === "1";
  } catch {
    return false;
  }
}

export function isAutoSyncEnabled(): boolean {
  try {
    const raw = localStorage.getItem(GDRIVE_AUTO_SYNC_KEY);
    return raw !== "0";
  } catch {
    return true;
  }
}

export function setAutoSyncEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(GDRIVE_AUTO_SYNC_KEY, enabled ? "1" : "0");
    notifyCloudSyncChanged();
  } catch { }
}

export function getCloudSyncStatus(): CloudSyncStatus {
  const connected = isGoogleDriveConnected();
  const email = (() => {
    try {
      return localStorage.getItem(GDRIVE_EMAIL_KEY) || "";
    } catch {
      return "";
    }
  })();
  const lastSyncedAt = (() => {
    try {
      const raw = localStorage.getItem(GDRIVE_LAST_SYNC_KEY);
      const n = raw ? Number(raw) : 0;
      return n > 0 && Number.isFinite(n) ? n : null;
    } catch {
      return null;
    }
  })();

  let state: CloudSyncState = currentState;
  if (!connected) {
    state = "disconnected";
  } else if (typeof navigator !== "undefined" && !navigator.onLine) {
    state = "offline";
  } else if (state === "disconnected") {
    state = "idle";
  }

  return {
    state,
    connected,
    email,
    clientId: getGoogleClientId(),
    autoSync: isAutoSyncEnabled(),
    lastSyncedAt,
    lastError: currentError,
    profilesCount: readBirthProfiles().length,
  };
}

function notifyCloudSyncChanged(): void {
  try {
    window.dispatchEvent(new CustomEvent(CLOUD_SYNC_CHANGE_EVENT));
  } catch { }
}

function setSyncState(state: CloudSyncState, error: string | null = null): void {
  currentState = state;
  currentError = error;
  notifyCloudSyncChanged();
}

function loadGisScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser environment required for Google Drive sync."));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (!navigator.onLine) {
    return Promise.reject(new Error("You are currently offline. Connect to the internet to sync."));
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => {
        gisLoadPromise = null;
        reject(new Error("Failed to load Google Sign-In script."));
      }, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error("Could not load Google Identity Services. Check your internet connection or ad-blocker."));
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

function getCachedToken(): string | null {
  if (memoryAccessToken && Date.now() < memoryTokenExpiresAt - 60_000) {
    return memoryAccessToken;
  }
  try {
    const token = localStorage.getItem(GDRIVE_TOKEN_KEY);
    const exp = Number(localStorage.getItem(GDRIVE_TOKEN_EXP_KEY) || "0");
    if (token && Number.isFinite(exp) && Date.now() < exp - 60_000) {
      memoryAccessToken = token;
      memoryTokenExpiresAt = exp;
      return token;
    }
  } catch { }
  return null;
}

function saveCachedToken(token: string, expiresInSec: number): void {
  const exp = Date.now() + expiresInSec * 1000;
  memoryAccessToken = token;
  memoryTokenExpiresAt = exp;
  try {
    localStorage.setItem(GDRIVE_TOKEN_KEY, token);
    localStorage.setItem(GDRIVE_TOKEN_EXP_KEY, String(exp));
  } catch { }
}

function clearCachedToken(): void {
  memoryAccessToken = null;
  memoryTokenExpiresAt = 0;
  try {
    localStorage.removeItem(GDRIVE_TOKEN_KEY);
    localStorage.removeItem(GDRIVE_TOKEN_EXP_KEY);
  } catch { }
}

async function requestAccessToken(interactive: boolean): Promise<string> {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error("Google OAuth Client ID is not configured. Add it in Cloud Sync settings first.");
  }

  const cached = getCachedToken();
  if (cached) {
    return cached;
  }

  // GIS tokenClient.requestAccessToken always attempts window.open(); never call it in background timers.
  if (!interactive) {
    throw new Error("NEEDS_REAUTH");
  }

  await loadGisScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error("Google OAuth2 client unavailable.");
  }

  const savedEmail = localStorage.getItem(GDRIVE_EMAIL_KEY) || undefined;

  return new Promise<string>((resolve, reject) => {
    let settled = false;
    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPES,
      hint: savedEmail,
      prompt: savedEmail ? "" : "select_account",
      callback: (resp) => {
        if (settled) return;
        settled = true;
        if (resp.error || !resp.access_token) {
          const msg = resp.error_description || resp.error || "Google authorization failed.";
          reject(new Error(msg));
          return;
        }
        const expiresInSec = typeof resp.expires_in === "number" ? resp.expires_in : 3500;
        saveCachedToken(resp.access_token, expiresInSec);
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        if (settled) return;
        settled = true;
        reject(new Error(err?.message || err?.type || "Google sign-in popup was closed or blocked."));
      },
    });

    tokenClient.requestAccessToken({
      prompt: savedEmail ? "" : "select_account",
      hint: savedEmail,
    });
  });
}

async function fetchUserEmail(accessToken: string): Promise<string> {
  try {
    const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return "";
    const data = (await res.json()) as { email?: string };
    return typeof data.email === "string" ? data.email : "";
  } catch {
    return "";
  }
}

async function findRemoteSyncFile(accessToken: string): Promise<{ id: string; modifiedTime?: string } | null> {
  const cachedId = localStorage.getItem(GDRIVE_FILE_ID_KEY);
  if (cachedId) {
    const checkRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(cachedId)}?fields=id,trashed,modifiedTime`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (checkRes.ok) {
      const meta = (await checkRes.json()) as { id?: string; trashed?: boolean; modifiedTime?: string };
      if (meta.id && !meta.trashed) {
        return { id: meta.id, modifiedTime: meta.modifiedTime };
      }
    }
    localStorage.removeItem(GDRIVE_FILE_ID_KEY);
  }

  const query = encodeURIComponent(`name='${SYNC_FILE_NAME}' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime)&pageSize=1`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    if (res.status === 401) {
      clearCachedToken();
      throw new Error("AUTH_EXPIRED");
    }
    throw new Error(`Google Drive search failed (${res.status}).`);
  }
  const data = (await res.json()) as { files?: { id: string; modifiedTime?: string }[] };
  const file = data.files?.[0] ?? null;
  if (file?.id) {
    localStorage.setItem(GDRIVE_FILE_ID_KEY, file.id);
  }
  return file;
}

async function downloadRemoteSyncFile(accessToken: string, fileId: string): Promise<unknown> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    throw new Error(`Failed to download sync data (${res.status}).`);
  }
  return res.json();
}

async function uploadSyncFile(accessToken: string, payload: unknown, existingFileId?: string): Promise<string> {
  const jsonBody = JSON.stringify(payload);

  if (existingFileId) {
    const res = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=media`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: jsonBody,
      }
    );
    if (!res.ok) {
      throw new Error(`Failed to update Google Drive sync file (${res.status}).`);
    }
    const updated = (await res.json()) as { id: string };
    return updated.id || existingFileId;
  }

  const boundary = `ejataka_sync_${Date.now().toString(36)}`;
  const metadata = JSON.stringify({
    name: SYNC_FILE_NAME,
    parents: ["appDataFolder"],
    mimeType: "application/json",
  });

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${jsonBody}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  if (!res.ok) {
    throw new Error(`Failed to create Google Drive sync file (${res.status}).`);
  }
  const created = (await res.json()) as { id: string };
  if (created.id) {
    localStorage.setItem(GDRIVE_FILE_ID_KEY, created.id);
  }
  return created.id;
}

export async function connectAndSyncGoogleDrive(): Promise<SyncExecutionResult> {
  return syncWithGoogleDrive({ interactive: true });
}

export async function syncWithGoogleDrive(options?: { interactive?: boolean }): Promise<SyncExecutionResult> {
  if (inFlightSync) return inFlightSync;

  const interactive = options?.interactive ?? false;
  const run = async (): Promise<SyncExecutionResult> => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncState("offline", "Offline — changes saved locally and will sync when online.");
      return {
        ok: false,
        message: "Offline — changes saved locally.",
        profilesCount: readBirthProfiles().length,
      };
    }

    setSyncState("syncing", null);

    try {
      let token: string;
      try {
        token = await requestAccessToken(interactive);
      } catch (authErr) {
        const msg = authErr instanceof Error ? authErr.message : "Authorization required";
        if (!interactive) {
          setSyncState("needs-reauth", "Session expired — click Sync Now to reconnect.");
          return {
            ok: false,
            needsReauth: true,
            message: "Session expired — click Sync Now to reconnect.",
            profilesCount: readBirthProfiles().length,
          };
        }
        throw new Error(msg);
      }

      localStorage.setItem(GDRIVE_CONNECTED_KEY, "1");
      if (!localStorage.getItem(GDRIVE_EMAIL_KEY)) {
        const email = await fetchUserEmail(token);
        if (email) localStorage.setItem(GDRIVE_EMAIL_KEY, email);
      }

      const remoteFile = await findRemoteSyncFile(token);
      let profilesCount = readBirthProfiles().length;

      if (remoteFile) {
        const remotePayload = await downloadRemoteSyncFile(token, remoteFile.id);
        suppressNextAutoSyncUntil = Date.now() + 5000;
        const mergeResult = applyMasterBackupPayload(remotePayload, { mode: "merge" });
        profilesCount = mergeResult.profilesCount;

        const lastSyncedAt = Number(localStorage.getItem(GDRIVE_LAST_SYNC_KEY) || "0");
        const localModifiedAt = getLocalDataModifiedAt();
        if (mergeResult.changedLocal || localModifiedAt > lastSyncedAt || lastSyncedAt === 0) {
          const freshPayload = buildMasterBackupPayload();
          await uploadSyncFile(token, freshPayload, remoteFile.id);
        }
      } else {
        const freshPayload = buildMasterBackupPayload();
        await uploadSyncFile(token, freshPayload);
        profilesCount = readBirthProfiles().length;
      }

      const syncedAt = Date.now();
      localStorage.setItem(GDRIVE_LAST_SYNC_KEY, String(syncedAt));
      setSyncState("idle", null);

      return {
        ok: true,
        message: `Synced ${profilesCount} birth profile(s) & all research profiles with Google Drive.`,
        profilesCount,
        lastSyncedAt: syncedAt,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Google Drive sync failed.";
      if (msg === "AUTH_EXPIRED") {
        setSyncState("needs-reauth", "Google session expired. Click Sync Now.");
        return {
          ok: false,
          needsReauth: true,
          message: "Google session expired. Click Sync Now.",
          profilesCount: readBirthProfiles().length,
        };
      }
      setSyncState("error", msg);
      return {
        ok: false,
        message: msg,
        profilesCount: readBirthProfiles().length,
      };
    } finally {
      inFlightSync = null;
    }
  };

  inFlightSync = run();
  return inFlightSync;
}

export function disconnectGoogleDrive(): void {
  try {
    if (memoryAccessToken && window.google?.accounts?.oauth2?.revoke) {
      window.google.accounts.oauth2.revoke(memoryAccessToken);
    }
  } catch { }
  clearCachedToken();
  localStorage.removeItem(GDRIVE_CONNECTED_KEY);
  localStorage.removeItem(GDRIVE_EMAIL_KEY);
  localStorage.removeItem(GDRIVE_FILE_ID_KEY);
  localStorage.removeItem(GDRIVE_LAST_SYNC_KEY);
  setSyncState("disconnected", null);
}

export function initGoogleDriveAutoSync(): void {
  if (autoSyncInitialized || typeof window === "undefined") return;
  autoSyncInitialized = true;

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  const scheduleSync = () => {
    if (Date.now() < suppressNextAutoSyncUntil) return;
    markLocalDataModified();
    if (!isGoogleDriveConnected() || !isAutoSyncEnabled() || !navigator.onLine) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      void syncWithGoogleDrive({ interactive: false });
    }, 3500);
  };

  window.addEventListener(PROFILES_CHANGE_EVENT, scheduleSync);
  window.addEventListener(MATRIMONY_BOOKS_CHANGE_EVENT, scheduleSync);
  window.addEventListener("online", () => {
    if (isGoogleDriveConnected() && isAutoSyncEnabled()) {
      void syncWithGoogleDrive({ interactive: false });
    } else {
      notifyCloudSyncChanged();
    }
  });
  window.addEventListener("offline", () => {
    notifyCloudSyncChanged();
  });

  // Preload GIS script & run initial background sync on app launch if a valid token is cached
  if (isGoogleDriveConnected() && navigator.onLine) {
    void loadGisScript().catch(() => {});
    if (isAutoSyncEnabled()) {
      if (getCachedToken()) {
        setTimeout(() => {
          void syncWithGoogleDrive({ interactive: false });
        }, 1500);
      } else {
        setSyncState("needs-reauth", "Session expired — click Sync Now to reconnect.");
      }
    }
  }
}
