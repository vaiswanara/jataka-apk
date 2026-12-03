import type { AppPageId } from "../components/Sidebar";

export type NavigationSection = "jataka" | "epata";

export const PLANET_PLACEMENT_FINDER_TITLE = "Planet Placement Finder";
export const DASHA_GOCHARA_FINDER_TITLE = "Dasha & Gochara Finder";

export const NAVIGATION_SECTIONS = [
  { id: "jataka", label: "e-Jataka" },
  { id: "epata", label: "e-PATA" },
] as const;

const LEARNING_PAGES: ReadonlySet<AppPageId> = new Set(["epata", "live-classes", "astrology-fundamentals", "student-learning", "chart-practice", "dasha-gochara-lab", "match-finder", "muhurtha-finder", "jataka-analyzer", "rule-studio", "tools", "research", "terminal"]);
const SHARED_PAGES: ReadonlySet<AppPageId> = new Set(["home", "profiles", "messages", "settings", "about", "support", "privacy"]);

export function getPageSection(page: AppPageId): NavigationSection | "shared" {
  if (LEARNING_PAGES.has(page)) return "epata";
  if (SHARED_PAGES.has(page)) return "shared";
  return "jataka";
}
