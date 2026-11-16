declare const __BUILD_INFO__: { commit: string; build: string; date: string } | undefined;

export interface BuildInfo {
  commit: string;
  build: string;
  date: string;
}

export const BUILD_INFO: BuildInfo =
  typeof __BUILD_INFO__ !== "undefined"
    ? __BUILD_INFO__
    : { commit: "d4876de", build: "7", date: "2026-11-16" };
