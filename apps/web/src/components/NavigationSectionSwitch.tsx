import { NAVIGATION_SECTIONS, type NavigationSection } from "../lib/navigationSections";

export interface NavigationSectionProps {
  navigationSection: NavigationSection;
  onSelectSection: (section: NavigationSection) => void;
}

export default function NavigationSectionSwitch({
  navigationSection,
  onSelectSection,
}: NavigationSectionProps) {
  return (
    <div className="navigation-section-switch" role="group" aria-label="App section">
      {NAVIGATION_SECTIONS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={navigationSection === id}
          onClick={() => onSelectSection(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
