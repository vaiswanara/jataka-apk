import { useState } from "react";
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

const HOUSE_SHORTCUTS: { label: string; houses: readonly number[] }[] = [
  { label: "Kendra", houses: [1, 4, 7, 10] },
  { label: "Trikona", houses: [1, 5, 9] },
  { label: "Upachaya", houses: [3, 6, 10, 11] },
  { label: "Dusthana", houses: [6, 8, 12] },
];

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
  const [targetFilterByCat, setTargetFilterByCat] = useState<Record<string, "all" | "graha" | "lord">>({});
  const [modeFilterByCat, setModeFilterByCat] = useState<Record<string, "all" | "require" | "avoid">>({});

  const visibleCategories = onlyCategories
    ? onlyCategories
        .map((id) => CATEGORIES.find((c) => c.id === id))
        .filter((c): c is (typeof CATEGORIES)[number] => Boolean(c && !excludedCategories.includes(c.id)))
    : CATEGORIES.filter((cat) => !excludedCategories.includes(cat.id));

  const formatSelectionPreview = (
    houses: number[],
    isRashi: boolean,
    isConjunction: boolean,
    isAvasthaLord: boolean,
    isAvasthaPlanet: boolean,
  ): string => {
    if (houses.length === 0) return "";
    if (houses.length > 4) return `${houses.length} selected`;
    if (isRashi) {
      return houses
        .map((id) => RASHI_NAMES.find((r) => r.index === id)?.name.slice(0, 3) ?? String(id))
        .join(", ");
    }
    if (isConjunction) {
      return houses
        .map((id) => CONJUNCTION_OPTIONS.find((c) => c.id === id)?.name ?? String(id))
        .join(", ");
    }
    if (isAvasthaLord) return houses.map((id) => `L${id}`).join(", ");
    if (isAvasthaPlanet) {
      return houses
        .map((id) => SANSKRIT_PLANET_SHORT[PLANETS[id - 1]] ?? PLANETS[id - 1] ?? String(id))
        .join(", ");
    }
    return houses.map((h) => `H${h}`).join(", ");
  };

  return visibleCategories.map((cat, catIdx) => {
    const rawGroups = BHAVA_RULE_GROUPS.filter((g) => g.category === cat.id);
    const activeCount = rawGroups
      .flatMap((g) => g.rules)
      .filter((r) => selections[r.key]?.enabled && (selections[r.key]?.houses.length ?? 0) > 0).length;

    const targetFilter = query || activeOnly ? "all" : (targetFilterByCat[cat.id] ?? "all");
    const modeFilter = query || activeOnly ? "all" : (modeFilterByCat[cat.id] ?? "all");
    const hasSubgroupFilters = rawGroups.length > 1;

    const filteredGroups = rawGroups
      .filter((g) => {
        if (targetFilter === "graha") return g.title.startsWith("Graha");
        if (targetFilter === "lord") return g.title.startsWith("Bhava Lord");
        return true;
      })
      .map(({ title, rules, category }) => {
        const matchingRules = rules.filter(({ key, label, target, required }) => {
          const isEnabled = selections[key]?.enabled && (selections[key]?.houses.length ?? 0) > 0;
          if (activeOnly && !isEnabled) return false;
          if (modeFilter === "require" && required === false) return false;
          if (modeFilter === "avoid" && required !== false) return false;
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

    if (filteredGroups.length === 0 && !hasSubgroupFilters) return null;
    if (filteredGroups.length === 0 && (query || activeOnly)) return null;

    const isAutoOpen = Boolean(query || activeOnly);

    return (
      <details key={cat.id} className="finder-condition-group" open={isAutoOpen ? true : undefined}>
        <summary>
          {startNumber !== undefined ? `${startNumber + catIdx}. ` : ""}{cat.title} <span>{activeCount > 0 ? `${activeCount} active · ` : ""}{cat.subtitle}</span>
        </summary>
        <p className="finder-category-description">{cat.description}</p>
        {hasSubgroupFilters && !query && !activeOnly && (
          <div className="finder-bhava-filter-bar">
            <div className="finder-bhava-filter-group" role="group" aria-label="Target filter">
              {(["all", "graha", "lord"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`finder-chip${targetFilter === t ? " active" : ""}`}
                  onClick={() => setTargetFilterByCat((prev) => ({ ...prev, [cat.id]: t }))}
                >
                  {t === "all" ? "All" : t === "graha" ? "Graha" : "Bhava Lord"}
                </button>
              ))}
            </div>
            <div className="finder-bhava-filter-group" role="group" aria-label="Rule mode filter">
              {(["all", "require", "avoid"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`finder-chip${modeFilter === m ? " active" : ""}`}
                  onClick={() => setModeFilterByCat((prev) => ({ ...prev, [cat.id]: m }))}
                >
                  {m === "all" ? "Both" : m === "require" ? "Require" : "Avoid"}
                </button>
              ))}
            </div>
          </div>
        )}
        {filteredGroups.map(({ title, rules }) => (
          <div key={title} className="finder-subgroup-container">
            {filteredGroups.length > 1 && (
              <div className="finder-subgroup-header">
                <h4>{title}</h4>
              </div>
            )}
            {rules.map(({ key, label, target, kind }) => {
              const { enabled, houses } = selections[key] ?? { enabled: false, houses: [] };
              const isRashi = kind === "rashi" || kind === "lord_rashi";
              const isAvasthaLord = kind === "avastha_lord";
              const isAvasthaPlanet = kind === "avastha_planet";
              const isConjunction = kind === "conjunction" || kind === "lord_conjunction";
              const isHouseRule = !isRashi && !isAvasthaLord && !isAvasthaPlanet && !isConjunction;
              const autoOpenRule = Boolean(
                query && (label.toLowerCase().includes(query) || (target && target.toLowerCase().includes(query)))
              );
              const previewText = formatSelectionPreview(
                houses,
                isRashi,
                isConjunction,
                isAvasthaLord,
                isAvasthaPlanet,
              );

              const toggleValue = (val: number) => {
                const exists = houses.includes(val);
                const nextHouses = exists
                  ? houses.filter((v) => v !== val)
                  : [...houses, val].sort((a, b) => a - b);
                onChange(key, {
                  enabled: nextHouses.length > 0 ? true : false,
                  houses: nextHouses,
                });
              };

              const applyPresetHouses = (presetHouses: readonly number[]) => {
                const allPresent = presetHouses.every((h) => houses.includes(h));
                const nextHouses = allPresent
                  ? houses.filter((h) => !presetHouses.includes(h))
                  : Array.from(new Set([...houses, ...presetHouses])).sort((a, b) => a - b);
                onChange(key, {
                  enabled: nextHouses.length > 0,
                  houses: nextHouses,
                });
              };

              return (
                <details key={key} className="finder-condition-options" open={autoOpenRule ? true : undefined}>
                  <summary>
                    <span>
                      {label}
                      {target && SANSKRIT_PLANET_SHORT[target] && ` (${SANSKRIT_PLANET_SHORT[target]})`}
                    </span>
                    <span className={enabled && houses.length > 0 ? "finder-rule-active-pill" : ""}>
                      {enabled && houses.length > 0
                        ? previewText
                        : houses.length > 0
                          ? `${houses.length} (off)`
                          : "Off"}
                    </span>
                  </summary>

                  <div className="finder-rule-compact-body">
                    <div className="finder-rule-actions-row">
                      {isHouseRule && (
                        <div className="finder-house-shortcuts">
                          {HOUSE_SHORTCUTS.map((sc) => {
                            const active = sc.houses.every((h) => houses.includes(h));
                            return (
                              <button
                                key={sc.label}
                                type="button"
                                className={`finder-shortcut-btn${active ? " active" : ""}`}
                                onClick={() => applyPresetHouses(sc.houses)}
                              >
                                {sc.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {houses.length > 0 && (
                        <button
                          type="button"
                          className="finder-shortcut-btn finder-shortcut-clear"
                          onClick={() => onChange(key, { enabled: false, houses: [] })}
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    <div
                      className={`finder-pill-grid${isHouseRule ? " houses" : isRashi ? " rashis" : ""}`}
                      role="group"
                      aria-label={label}
                    >
                      {isConjunction ? (
                        CONJUNCTION_OPTIONS.map(({ id: optId, name: optName }) => (
                          <button
                            key={optId}
                            type="button"
                            className={`finder-option-pill${houses.includes(optId) ? " active" : ""}`}
                            onClick={() => toggleValue(optId)}
                          >
                            {optName}
                          </button>
                        ))
                      ) : isAvasthaLord ? (
                        LORD_NUMBERS.map((lordNum) => (
                          <button
                            key={lordNum}
                            type="button"
                            className={`finder-option-pill${houses.includes(lordNum) ? " active" : ""}`}
                            onClick={() => toggleValue(lordNum)}
                          >
                            {formatLordName(lordNum)}
                          </button>
                        ))
                      ) : isAvasthaPlanet ? (
                        (AVASHTA_PLANET_SUBSETS[target ?? ""] ?? AVASHTA_PLANET_SUBSETS.neecha).map((planetIndex) => (
                          <button
                            key={planetIndex}
                            type="button"
                            className={`finder-option-pill${houses.includes(planetIndex) ? " active" : ""}`}
                            onClick={() => toggleValue(planetIndex)}
                          >
                            {formatPlanetName(PLANETS[planetIndex - 1], "sanskrit")}
                          </button>
                        ))
                      ) : isRashi ? (
                        RASHI_NAMES.map(({ index: rashiNum, name }) => (
                          <button
                            key={rashiNum}
                            type="button"
                            className={`finder-option-pill${houses.includes(rashiNum) ? " active" : ""}`}
                            onClick={() => toggleValue(rashiNum)}
                          >
                            {name}
                          </button>
                        ))
                      ) : (
                        BHAVA_NUMBERS.map((house) => (
                          <button
                            key={house}
                            type="button"
                            className={`finder-option-pill${houses.includes(house) ? " active" : ""}`}
                            onClick={() => toggleValue(house)}
                          >
                            H{house}
                          </button>
                        ))
                      )}
                    </div>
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
