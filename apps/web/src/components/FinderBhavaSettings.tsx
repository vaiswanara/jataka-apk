import { BHAVA_NUMBERS, BHAVA_RULE_GROUPS, RASHI_NAMES, type BhavaSelections } from "../lib/sunriseBhavaRules";
import { SANSKRIT_PLANET_SHORT } from "../lib/settings";

type Props = {
  selections: BhavaSelections;
  onChange: (key: string, selection: BhavaSelections[string]) => void;
};

export default function FinderBhavaSettings({ selections, onChange }: Props) {
  return BHAVA_RULE_GROUPS.map(({ title, rules }) => (
    <details key={title} className="finder-condition-group">
      <summary>{title}</summary>
      {title === "Graha Placement" && <>
        <p>A named planet can occupy any one selected house. A group requirement applies to every selected house.</p>
        <p>Group rules use Guru and Sukra as benefics and Kuja, Shani, Rahu and Ketu as malefics. Use individual rules for Surya, Chandra and Budha.</p>
      </>}
      {title === "Graha Drishti" && <>
        <p>Aspect requirements apply to every selected house. Use individual rules for Surya, Chandra and Budha.</p>
        <p>Group aspects use Guru and Sukra as benefics and Kuja and Shani as malefics. Rahu and Ketu have no aspect rule in this app.</p>
      </>}
      {title === "Graha Rashi Placement" && <>
        <p>A named planet can occupy any one selected zodiac sign. A group requirement applies to every selected sign.</p>
        <p>Group rules use Guru and Sukra as benefics and Kuja, Shani, Rahu and Ketu as malefics. Use individual rules for Surya, Chandra and Budha.</p>
      </>}
      {rules.map(({ key, label, target, kind }) => {
        const { enabled, houses } = selections[key] ?? { enabled: false, houses: [] };
        const isRashi = kind === "rashi";
        return <details key={key} className="finder-condition-options">
          <summary>{label}{target && SANSKRIT_PLANET_SHORT[target] && ` (${SANSKRIT_PLANET_SHORT[target]})`}
            {" "}<span>{houses.length} selected{!enabled && " · Filter off"}</span></summary>
          <label>
            <input type="checkbox" checked={enabled} onChange={(event) => onChange(key, { houses, enabled: event.target.checked })} />
            Apply this rule
          </label>
          <div className="finder-option-grid" role="group" aria-label={label}>
            {isRashi
              ? RASHI_NAMES.map(({ index: rashiNum, name }) => (
                <label key={rashiNum}>
                  <input type="checkbox" checked={houses.includes(rashiNum)} onChange={(event) => onChange(key, {
                    enabled: enabled || (event.target.checked && houses.length === 0),
                    houses: event.target.checked ? [...houses, rashiNum].sort((a, b) => a - b) : houses.filter((value) => value !== rashiNum),
                  })} />
                  {name}
                </label>
              ))
              : BHAVA_NUMBERS.map((house) => (
                <label key={house}>
                  <input type="checkbox" checked={houses.includes(house)} onChange={(event) => onChange(key, {
                    enabled: enabled || (event.target.checked && houses.length === 0),
                    houses: event.target.checked ? [...houses, house].sort((a, b) => a - b) : houses.filter((value) => value !== house),
                  })} />
                  House {house}
                </label>
              ))}
          </div>
        </details>;
      })}
    </details>
  ));
}
