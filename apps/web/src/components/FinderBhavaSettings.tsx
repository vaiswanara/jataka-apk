import {
  BHAVA_NUMBERS,
  BHAVA_RULE_GROUPS,
  LORD_NUMBERS,
  PLANETS,
  RASHI_NAMES,
  formatLordName,
  type BhavaSelections,
} from "../lib/sunriseBhavaRules";
import { SANSKRIT_PLANET_SHORT, formatPlanetName } from "../lib/settings";

type Props = {
  selections: BhavaSelections;
  onChange: (key: string, selection: BhavaSelections[string]) => void;
};

const AVASHTA_PLANET_SUBSETS: Record<string, readonly number[]> = {
  neecha: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  combust: [3, 4, 5, 6, 7],
  retrograde: [3, 4, 5, 6, 7],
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
      {title === "Bhava Lord Placement" && <>
        <p>The lord of each house is determined dynamically based on the Muhurtha Lagna.</p>
        <p>Select allowed or forbidden houses (counted from Lagna) for each Bhava Lord.</p>
      </>}
      {title === "Bhava Lord Rashi Placement" && <>
        <p>Select allowed or forbidden zodiac signs for each Bhava Lord.</p>
      </>}
      {title === "Graha & Lord Avasthelu (Dignity & Motion)" && <>
        <p>Reject candidate times where the chosen lords or planets are debilitated (Neecha), combust (Astangata), or retrograde (Vakri).</p>
      </>}
      {rules.map(({ key, label, target, kind }) => {
        const { enabled, houses } = selections[key] ?? { enabled: false, houses: [] };
        const isRashi = kind === "rashi" || kind === "lord_rashi";
        const isAvasthaLord = kind === "avastha_lord";
        const isAvasthaPlanet = kind === "avastha_planet";
        return <details key={key} className="finder-condition-options">
          <summary>{label}{target && SANSKRIT_PLANET_SHORT[target] && ` (${SANSKRIT_PLANET_SHORT[target]})`}
            {" "}<span>{houses.length} selected{!enabled && " · Filter off"}</span></summary>
          <label>
            <input type="checkbox" checked={enabled} onChange={(event) => onChange(key, { houses, enabled: event.target.checked })} />
            Apply this rule
          </label>
          <div className="finder-option-grid" role="group" aria-label={label}>
            {isAvasthaLord ? (
              LORD_NUMBERS.map((lordNum) => (
                <label key={lordNum}>
                  <input type="checkbox" checked={houses.includes(lordNum)} onChange={(event) => onChange(key, {
                    enabled: enabled || (event.target.checked && houses.length === 0),
                    houses: event.target.checked ? [...houses, lordNum].sort((a, b) => a - b) : houses.filter((value) => value !== lordNum),
                  })} />
                  {formatLordName(lordNum)}
                </label>
              ))
            ) : isAvasthaPlanet ? (
              (AVASHTA_PLANET_SUBSETS[target ?? ""] ?? AVASHTA_PLANET_SUBSETS.neecha).map((planetIndex) => (
                <label key={planetIndex}>
                  <input type="checkbox" checked={houses.includes(planetIndex)} onChange={(event) => onChange(key, {
                    enabled: enabled || (event.target.checked && houses.length === 0),
                    houses: event.target.checked ? [...houses, planetIndex].sort((a, b) => a - b) : houses.filter((value) => value !== planetIndex),
                  })} />
                  {formatPlanetName(PLANETS[planetIndex - 1], "sanskrit")}
                </label>
              ))
            ) : isRashi ? (
              RASHI_NAMES.map(({ index: rashiNum, name }) => (
                <label key={rashiNum}>
                  <input type="checkbox" checked={houses.includes(rashiNum)} onChange={(event) => onChange(key, {
                    enabled: enabled || (event.target.checked && houses.length === 0),
                    houses: event.target.checked ? [...houses, rashiNum].sort((a, b) => a - b) : houses.filter((value) => value !== rashiNum),
                  })} />
                  {name}
                </label>
              ))
            ) : (
              BHAVA_NUMBERS.map((house) => (
                <label key={house}>
                  <input type="checkbox" checked={houses.includes(house)} onChange={(event) => onChange(key, {
                    enabled: enabled || (event.target.checked && houses.length === 0),
                    houses: event.target.checked ? [...houses, house].sort((a, b) => a - b) : houses.filter((value) => value !== house),
                  })} />
                  House {house}
                </label>
              ))
            )}
          </div>
        </details>;
      })}
    </details>
  ));
}
