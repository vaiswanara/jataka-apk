import { FINDER_OPTIONS, getFinderConditionGroups, hasFinderOptions,
  type FinderConditionOverrides, type FinderConditions } from "../lib/sunriseFinderConditions";

export default function FinderConditionGroups({ groups, conditions, onChange }: {
  groups: ReturnType<typeof getFinderConditionGroups>;
  conditions: FinderConditions;
  onChange: (changes: FinderConditionOverrides) => void;
}) {
  return groups.map(({ title, conditions: group }) => (
    <details key={title} className="finder-condition-group">
      <summary>{title} <span>{group.filter(({ key }) => conditions[key]).length} / {group.length} enabled</span></summary>
      {group.map(({ key, label }) => {
        const toggle = <label key={key}>
          <input type="checkbox" checked={conditions[key]}
            onChange={(event) => onChange({ [key]: event.target.checked })} />
          {hasFinderOptions(key) ? `Apply ${label} filter` : label}
        </label>;
        if (!hasFinderOptions(key)) return toggle;
        const options = FINDER_OPTIONS[key];
        const selected = conditions.options[key];
        return <details key={key} className="finder-condition-options">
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
  ));
}
