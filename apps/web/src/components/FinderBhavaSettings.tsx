import {
  BHAVA_NUMBERS,
  BHAVA_RULE_GROUPS,
  CONJUNCTION_OPTIONS,
  LORD_NUMBERS,
  PLANETS,
  RASHI_NAMES,
  formatLordName,
  type BhavaRuleCategory,
  type BhavaSelections,
} from "../lib/sunriseBhavaRules";
import { SANSKRIT_PLANET_SHORT, formatPlanetName } from "../lib/settings";

type Props = {
  selections: BhavaSelections;
  onChange: (key: string, selection: BhavaSelections[string]) => void;
  searchQuery?: string;
  activeOnly?: boolean;
  excludedCategories?: BhavaRuleCategory[];
  onlyCategories?: BhavaRuleCategory[];
  startNumber?: number;
};

const AVASHTA_PLANET_SUBSETS: Record<string, readonly number[]> = {
  neecha: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  combust: [3, 4, 5, 6, 7],
  retrograde: [3, 4, 5, 6, 7],
};

const CATEGORIES: {
  id: BhavaRuleCategory;
  title: string;
  subtitle: string;
  description: string;
}[] = [
    {
      id: "placement",
      title: "Placement",
      subtitle: "Graha & Bhava Lord house placements",
      description: "Specify allowed or forbidden houses (counted from Lagna) for specific planets or dynamic Bhava Lords.",
    },
    {
      id: "aspect",
      title: "Aspect (Drishti)",
      subtitle: "Graha & Bhava Lord aspects on houses",
      description: "Specify required or forbidden aspects on houses. Useful for requiring Lagna Lord or Benefic aspect, and blocking 6, 8, 12 Functional Malefic lords' aspects.",
    },
    {
      id: "conjunction",
      title: "Conjunction (Yuti)",
      subtitle: "Graha & Bhava Lord conjunctions",
      description: "Specify required or forbidden planetary conjunctions (in the same sign). Supports Benefic and Malefic groups.",
    },
    {
      id: "rashi",
      title: "Rashi Placement",
      subtitle: "Graha & Bhava Lord zodiac signs",
      description: "Specify allowed or forbidden zodiac signs (Mesha to Meena) for planets or Bhava Lords.",
    },
    {
      id: "avastha",
      title: "Dignity & Avasthas",
      subtitle: "Debilitated, combust, or retrograde filters",
      description: "Reject candidate times where chosen lords or planets are debilitated (Neecha), combust (Astangata), or retrograde (Vakri).",
    },
    {
      id: "shuddhi",
      title: "Bhava Shuddhi",
      subtitle: "Houses required to be empty",
      description: "Ensure selected houses have no planetary occupation.",
    },
  ];

export default function FinderBhavaSettings({
  selections,
  onChange,
  searchQuery = "",
  activeOnly = false,
  excludedCategories = [],
  onlyCategories,
  startNumber,
}: Props) {
  const query = searchQuery.trim().toLowerCase();
  const visibleCategories = onlyCategories
    ? onlyCategories
        .map((id) => CATEGORIES.find((c) => c.id === id))
        .filter((c): c is (typeof CATEGORIES)[number] => Boolean(c && !excludedCategories.includes(c.id)))
    : CATEGORIES.filter((cat) => !excludedCategories.includes(cat.id));

  return visibleCategories.map((cat, catIdx) => {
    const rawGroups = BHAVA_RULE_GROUPS.filter((g) => g.category === cat.id);
    const activeCount = rawGroups
      .flatMap((g) => g.rules)
      .filter((r) => selections[r.key]?.enabled && (selections[r.key]?.houses.length ?? 0) > 0).length;

    const filteredGroups = rawGroups
      .map(({ title, rules, category }) => {
        const matchingRules = rules.filter(({ key, label, target }) => {
          const isEnabled = selections[key]?.enabled && (selections[key]?.houses.length ?? 0) > 0;
          if (activeOnly && !isEnabled) return false;
          if (!query) return true;
          const keyMatches = key.toLowerCase().includes(query);
          const labelMatches = label.toLowerCase().includes(query);
          const targetMatches = Boolean(target && target.toLowerCase().includes(query));
          const groupTitleMatches = title.toLowerCase().includes(query);
          const catTitleMatches = cat.title.toLowerCase().includes(query);
          return keyMatches || labelMatches || targetMatches || groupTitleMatches || catTitleMatches;
        });
        return { title, rules: matchingRules, category };
      })
      .filter((g) => g.rules.length > 0);

    if (filteredGroups.length === 0) return null;

    const isAutoOpen = Boolean(query || activeOnly);

    return (
      <details key={cat.id} className="finder-condition-group" open={isAutoOpen ? true : undefined}>
        <summary>
          {startNumber !== undefined ? `${startNumber + catIdx}. ` : ""}{cat.title} <span>{activeCount > 0 ? `${activeCount} active · ` : ""}{cat.subtitle}</span>
        </summary>
        <p className="finder-category-description">{cat.description}</p>
        {filteredGroups.map(({ title, rules }) => (
          <div key={title} className="finder-subgroup-container">
            {filteredGroups.length > 1 && (
              <div className="finder-subgroup-header">
                <h4>{title}</h4>
              </div>
            )}
            {title === "Graha Placement" && (
              <p className="finder-category-description">
                A named planet can occupy any one selected house. A group requirement applies to every selected house.
              </p>
            )}
            {title === "Bhava Lord Placement" && (
              <p className="finder-category-description">
                The lord of each house is determined dynamically based on the Muhurtha Lagna.
              </p>
            )}
            {title === "Graha Drishti" && (
              <p className="finder-category-description">
                Aspect requirements apply to every selected house. Group aspects use Guru/Sukra as benefics and Kuja/Shani as malefics.
              </p>
            )}
            {title === "Bhava Lord Drishti" && (
              <p className="finder-category-description">
                Aspects cast by dynamic Bhava Lords or Functional Benefics (1, 4, 5, 7, 9, 10) / Malefics (6, 8, 12).
              </p>
            )}
            {title === "Graha Conjunction" && (
              <p className="finder-category-description">
                Required or forbidden conjunction in the same sign. Use Benefics (Guru, Sukra) or Malefics (Surya, Kuja, Shani, Rahu, Ketu).
              </p>
            )}
            {title === "Bhava Lord Conjunction" && (
              <p className="finder-category-description">
                Conjunction requirements for each dynamic Bhava Lord in any house.
              </p>
            )}
            {title === "Graha Rashi Placement" && (
              <p className="finder-category-description">
                A named planet can occupy any one selected zodiac sign.
              </p>
            )}
            {rules.map(({ key, label, target, kind }) => {
              const { enabled, houses } = selections[key] ?? { enabled: false, houses: [] };
              const isRashi = kind === "rashi" || kind === "lord_rashi";
              const isAvasthaLord = kind === "avastha_lord";
              const isAvasthaPlanet = kind === "avastha_planet";
              const isConjunction = kind === "conjunction" || kind === "lord_conjunction";
              const autoOpenRule = Boolean(
                query && (label.toLowerCase().includes(query) || (target && target.toLowerCase().includes(query)))
              );
              return (
                <details key={key} className="finder-condition-options" open={autoOpenRule ? true : undefined}>
                  <summary>
                    {label}
                    {target && SANSKRIT_PLANET_SHORT[target] && ` (${SANSKRIT_PLANET_SHORT[target]})`}{" "}
                    <span>
                      {houses.length} selected{!enabled && " · Filter off"}
                    </span>
                  </summary>
                  <label>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(event) => onChange(key, { houses, enabled: event.target.checked })}
                    />
                    Apply this rule
                  </label>
                  <div className="finder-option-grid" role="group" aria-label={label}>
                    {isConjunction ? (
                      CONJUNCTION_OPTIONS.map(({ id: optId, name: optName }) => (
                        <label key={optId}>
                          <input
                            type="checkbox"
                            checked={houses.includes(optId)}
                            onChange={(event) =>
                              onChange(key, {
                                enabled: enabled || (event.target.checked && houses.length === 0),
                                houses: event.target.checked
                                  ? [...houses, optId].sort((a, b) => a - b)
                                  : houses.filter((value) => value !== optId),
                              })
                            }
                          />
                          {optName}
                        </label>
                      ))
                    ) : isAvasthaLord ? (
                      LORD_NUMBERS.map((lordNum) => (
                        <label key={lordNum}>
                          <input
                            type="checkbox"
                            checked={houses.includes(lordNum)}
                            onChange={(event) =>
                              onChange(key, {
                                enabled: enabled || (event.target.checked && houses.length === 0),
                                houses: event.target.checked
                                  ? [...houses, lordNum].sort((a, b) => a - b)
                                  : houses.filter((value) => value !== lordNum),
                              })
                            }
                          />
                          {formatLordName(lordNum)}
                        </label>
                      ))
                    ) : isAvasthaPlanet ? (
                      (AVASHTA_PLANET_SUBSETS[target ?? ""] ?? AVASHTA_PLANET_SUBSETS.neecha).map((planetIndex) => (
                        <label key={planetIndex}>
                          <input
                            type="checkbox"
                            checked={houses.includes(planetIndex)}
                            onChange={(event) =>
                              onChange(key, {
                                enabled: enabled || (event.target.checked && houses.length === 0),
                                houses: event.target.checked
                                  ? [...houses, planetIndex].sort((a, b) => a - b)
                                  : houses.filter((value) => value !== planetIndex),
                              })
                            }
                          />
                          {formatPlanetName(PLANETS[planetIndex - 1], "sanskrit")}
                        </label>
                      ))
                    ) : isRashi ? (
                      RASHI_NAMES.map(({ index: rashiNum, name }) => (
                        <label key={rashiNum}>
                          <input
                            type="checkbox"
                            checked={houses.includes(rashiNum)}
                            onChange={(event) =>
                              onChange(key, {
                                enabled: enabled || (event.target.checked && houses.length === 0),
                                houses: event.target.checked
                                  ? [...houses, rashiNum].sort((a, b) => a - b)
                                  : houses.filter((value) => value !== rashiNum),
                              })
                            }
                          />
                          {name}
                        </label>
                      ))
                    ) : (
                      BHAVA_NUMBERS.map((house) => (
                        <label key={house}>
                          <input
                            type="checkbox"
                            checked={houses.includes(house)}
                            onChange={(event) =>
                              onChange(key, {
                                enabled: enabled || (event.target.checked && houses.length === 0),
                                houses: event.target.checked
                                  ? [...houses, house].sort((a, b) => a - b)
                                  : houses.filter((value) => value !== house),
                              })
                            }
                          />
                          House {house}
                        </label>
                      ))
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        ))}
      </details>
    );
  });
}
