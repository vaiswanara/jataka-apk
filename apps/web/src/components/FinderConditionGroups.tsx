import { FINDER_OPTIONS, getFinderConditionGroups, hasFinderOptions,
  type FinderConditionOverrides, type FinderConditions } from "../lib/sunriseFinderConditions";

export default function FinderConditionGroups({
  groups,
  conditions,
  onChange,
  searchQuery = "",
  activeOnly = false,
  startNumber,
}: {
  groups: ReturnType<typeof getFinderConditionGroups>;
  conditions: FinderConditions;
  onChange: (changes: FinderConditionOverrides) => void;
  searchQuery?: string;
  activeOnly?: boolean;
  startNumber?: number;
}) {
  const query = searchQuery.trim().toLowerCase();

  return groups.map(({ title, conditions: group }, groupIdx) => {
    const filteredGroup = group.filter(({ key, label }) => {
      if (activeOnly && !conditions[key]) return false;
      if (!query) return true;
      const keyMatches = key.toLowerCase().includes(query);
      const labelMatches = label.toLowerCase().includes(query);
      const optionsMatch = hasFinderOptions(key) && FINDER_OPTIONS[key].some((o) => o.label.toLowerCase().includes(query));
      return keyMatches || labelMatches || optionsMatch;
    });

    if (filteredGroup.length === 0) return null;

    const isAutoOpen = Boolean(query || activeOnly);

    return (
      <details key={title} className="finder-condition-group" open={isAutoOpen ? true : undefined}>
        <summary>{startNumber !== undefined ? `${startNumber + groupIdx}. ` : ""}{title} <span>{group.filter(({ key }) => conditions[key]).length} / {group.length} enabled</span></summary>
        {filteredGroup.map(({ key, label }) => {
          const toggle = <label key={key}>
            <input type="checkbox" checked={conditions[key]}
              onChange={(event) => onChange({ [key]: event.target.checked })} />
            {hasFinderOptions(key) ? `Apply ${label} filter` : label}
          </label>;
          if (!hasFinderOptions(key)) return toggle;
          const options = FINDER_OPTIONS[key];
          const selected = conditions.options[key];
          const matchingOptions = query
            ? options.filter((o) => o.label.toLowerCase().includes(query))
            : options;
          const autoOpenOption = Boolean(query && matchingOptions.length > 0);

          return <details key={key} className="finder-condition-options" open={autoOpenOption ? true : undefined}>
            <summary>{label} <span>{selected.length} / {options.length} allowed{!conditions[key] && " · Filter off"}</span></summary>
            {toggle}
            <div className="finder-option-grid">
              {options.map(({ key: option, label: optionLabel }) => (
                <label key={option}>
                  <input type="checkbox" checked={selected.includes(option)} onChange={(event) => onChange({
                    options: { [key]: event.target.checked ? [...selected, option] : selected.filter((value) => value !== option) },
                  })} />
                  {optionLabel}
                </label>
              ))}
            </div>
          </details>;
        })}
      </details>
    );
  });
}
