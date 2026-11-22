/**
 * e-Jataka 1.0 - App Update Detection & Activation Service
 * Detects newly pushed builds via:
 * 1. Remote `version.json` comparison against running `BUILD_INFO`
 * 2. ServiceWorker lifecycle (`waiting`, `updatefound`, controller change)
 * Provides a clean reactive subscription for the Home Screen update symbol.
 */

import { BUILD_INFO } from "./buildInfo";
import { logger } from "./logger";

type UpdateListener = (available: boolean) => void;

let updateAvailable = false;
let isUpdating = false;
let latestRemoteBuild = "";
let latestRemoteCommit = "";
const listeners = new Set<UpdateListener>();

function notify(): void {
  listeners.forEach((fn) => {
    try {
      fn(updateAvailable);
    } catch {}
  });
}

export function isAppUpdateAvailable(): boolean {
  return updateAvailable;
}

export function subscribeToAppUpdate(fn: UpdateListener): () => void {
  listeners.add(fn);
  fn(updateAvailable);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * Checks if a newer build is deployed on the server.
 */
export async function checkForAppUpdate(): Promise<boolean> {
  // Support testing via localStorage or URL query param (?test_update=1 or ?update=1)
  if (
    typeof window !== "undefined" &&
    (window.localStorage?.getItem("ejataka_test_update") === "1" ||
      new URLSearchParams(window.location.search).has("test_update") ||
      new URLSearchParams(window.location.search).has("update"))
  ) {
    updateAvailable = true;
    notify();
    return true;
  }

  let foundNewBuild = false;

  // 1. Fetch remote version.json with cache-busting
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, {
      cache: "no-store",
      headers: { Pragma: "no-cache", "Cache-Control": "no-cache" },
    });
    if (res.ok) {
      const data = (await res.json()) as { build?: string; commit?: string };
      const currentBuild = String(BUILD_INFO.build || "").trim();
      const currentCommit = String(BUILD_INFO.commit || "").trim();
      const remoteBuild = String(data.build || "").trim();
      const remoteCommit = String(data.commit || "").trim();
      latestRemoteBuild = remoteBuild;
      latestRemoteCommit = remoteCommit;

      const appliedBuild = typeof window !== "undefined" ? window.localStorage?.getItem("ejataka_applied_build") : null;
      const appliedCommit = typeof window !== "undefined" ? window.localStorage?.getItem("ejataka_applied_commit") : null;

      // If the user already applied this exact build/commit, don't show the update prompt again
      const alreadyApplied =
        (remoteBuild && remoteBuild === appliedBuild) ||
        (remoteCommit && remoteCommit === appliedCommit);

      if (!alreadyApplied) {
        const isDifferentCommit =
          Boolean(remoteCommit) &&
          Boolean(currentCommit) &&
          remoteCommit !== "dev" &&
          remoteCommit !== currentCommit;

        const remoteNum = parseInt(remoteBuild, 10);
        const currentNum = parseInt(currentBuild, 10);
        const isHigherBuild =
          !isNaN(remoteNum) && !isNaN(currentNum) && remoteNum > currentNum;

        const isDifferentBuild =
          Boolean(remoteBuild) &&
          Boolean(currentBuild) &&
          remoteBuild !== currentBuild &&
          isNaN(remoteNum);

        if (isDifferentCommit || isHigherBuild || isDifferentBuild) {
          foundNewBuild = true;
        }
      }
    }
  } catch {
    // Network offline or failed fetch
  }

  // 2. Service Worker check
  if ("serviceWorker" in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        // Check if a service worker is already waiting to activate
        if (reg.waiting) {
          foundNewBuild = true;
        }

        // Trigger background check on SW
        reg.update().catch(() => {});

        // Listen for new worker installation
        reg.onupdatefound = () => {
          const installing = reg.installing;
          if (installing) {
            installing.onstatechange = () => {
              if (installing.state === "installed" && navigator.serviceWorker.controller) {
                updateAvailable = true;
                notify();
                logger.info("System", "New app build detected in background.");
              }
            };
          }
        };
      }
    } catch {}
  }

  if (foundNewBuild) {
    if (!updateAvailable) {
      updateAvailable = true;
      notify();
      logger.info("System", "New app build available on server.");
    }
  } else {
    if (updateAvailable) {
      updateAvailable = false;
      notify();
    }
  }

  return updateAvailable;
}

/**
 * Applies the update by flushing caches and reloading the page into the fresh build.
 */
export async function applyAppUpdate(): Promise<void> {
  if (isUpdating) return;
  isUpdating = true;

  logger.activity("System", "User clicked update button: applying new build.");

  // Save the applied build marker so it won't trigger immediately again
  try {
    if (latestRemoteBuild) {
      localStorage.setItem("ejataka_applied_build", latestRemoteBuild);
    } else if (BUILD_INFO.build) {
      localStorage.setItem("ejataka_applied_build", String(BUILD_INFO.build));
    }
    if (latestRemoteCommit) {
      localStorage.setItem("ejataka_applied_commit", latestRemoteCommit);
    }
    localStorage.removeItem("ejataka_test_update");
  } catch {}

  // Instantly mark update as cleared in local UI state
  updateAvailable = false;
  notify();

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.waiting) {
        const reload = () => {
          clearTimeout(fallback);
          navigator.serviceWorker.removeEventListener("controllerchange", reload);
          window.location.reload();
        };
        const fallback = setTimeout(reload, 2000);
        navigator.serviceWorker.addEventListener("controllerchange", reload);
        reg.waiting.postMessage({ type: "SKIP_WAITING" });
        return;
      }
    }
  } catch (err) {
    console.warn("Service worker update failed:", err);
  }
  window.location.reload();
}

// Start auto-checking on load and periodically
if (typeof window !== "undefined") {
  // Check shortly after boot
  setTimeout(() => {
    void checkForAppUpdate();
  }, 2500);

  // Check whenever app becomes visible (e.g. user unlocks phone or tabs back)
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      void checkForAppUpdate();
    }
  });

  // Check whenever network comes back online
  window.addEventListener("online", () => {
    void checkForAppUpdate();
  });

  // Check periodically every 5 minutes
  setInterval(() => {
    void checkForAppUpdate();
  }, 5 * 60 * 1000);

  // Developer / debug helper attached to window
  (window as unknown as { __ejataka_simulate_update: (val?: boolean) => void }).__ejataka_simulate_update = (
    val = true
  ) => {
    updateAvailable = val;
    notify();
    console.log(`[e-Jataka] Update available set to: ${val}`);
  };
}
