import type { AppPageId } from "../components/Sidebar";

export type NavigationSection = "jataka" | "epata";

export const NAVIGATION_SECTIONS = [
  { id: "jataka", label: "e-Jataka" },
  { id: "epata", label: "e-PATA" },
] as const;

const LEARNING_PAGES: ReadonlySet<AppPageId> = new Set(["epata", "live-classes", "student-learning", "chart-practice", "tools"]);
const SHARED_PAGES: ReadonlySet<AppPageId> = new Set(["home", "messages", "settings", "about", "support", "privacy"]);

export function getPageSection(page: AppPageId): NavigationSection | "shared" {
  if (LEARNING_PAGES.has(page)) return "epata";
  if (SHARED_PAGES.has(page)) return "shared";
  return "jataka";
}
