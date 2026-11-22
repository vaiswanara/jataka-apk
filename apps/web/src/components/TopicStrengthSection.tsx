import { ArrowUpRight } from "lucide-react";
import { formatPlanetName, formatRashiName, type AppSettings } from "../lib/settings";
import { PRACTICE_PLANETS } from "../lib/studentLearningChart";
import {
  type getTopicStrength,
  NATURE_LABELS,
  REVIEW_GUIDANCE,
} from "../lib/topicStrength";

const BHAVA_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

type Result = ReturnType<typeof getTopicStrength>;
type PlanetEntry = NonNullable<ReturnType<Result["planets"]["get"]>>;

export type StrengthSelection = { bhava: (typeof BHAVA_NUMBERS)[number]; karaka: string };

export default function TopicStrengthSection({
  selection,
  result,
  settings,
  onSelectionChange,
  onShowEvidence,
}: {
  selection: StrengthSelection;
  result: Result;
  settings: AppSettings;
  onSelectionChange: (selection: StrengthSelection) => void;
  onShowEvidence: () => void;
}) {
  const { bhava, karaka } = selection;
  const [house] = result.houses;
  const [observations] = result.houseObservations;
  const rashiName = (index: number) => formatRashiName(index, settings.rashiNaming);
  const planetName = (name: string) => formatPlanetName(name, settings.planetNaming);

  function renderPlanet(title: string, { name, strength, roles, nature }: PlanetEntry) {
    return (
      <article className="student-learning-details">
        <h3>{title}</h3>
        <h4>{planetName(name)}</h4>
        <small>{roles.join(" · ")}</small>
        {strength ? (
          <dl>
            <div><dt>Placement</dt><dd>{rashiName(strength.rasiIndex)} · Bhava {strength.bhava}</dd></div>
            <div><dt>Natural planetary nature</dt><dd>{NATURE_LABELS[nature]}</dd></div>
            <div>
              <dt>Planetary strength and conditions</dt>
              <dd>
                <ul>
                  <li>Dignity · {strength.dignity || "Unavailable"}</li>
                  <li>Own sign · {strength.ownSign ? "Yes" : "No"}</li>
                  <li>Combustion · {name === "Sun" ? "Not applicable" : strength.isCombust === undefined
                    ? "Unavailable" : strength.isCombust ? "Combust" : "Not combust"}</li>
                  <li>Retrogression · {name === "Sun" || name === "Moon" ? "Not applicable" : strength.isRetrograde === undefined
                    ? "Unavailable" : strength.isRetrograde ? "Retrograde" : "Direct"}</li>
                </ul>
              </dd>
            </div>
            <div>
              <dt>Functional lordships</dt>
              <dd>{strength.lordships.length ? (
                <ul>{strength.lordships.map(({ bhava, group }) => (
                  <li key={bhava}>Bhava {bhava} · {group}</li>
                ))}</ul>
              ) : "No lordship in the chart's Rashi lordship table."}</dd>
            </div>
            <div>
              <dt>Planets in the same Rashi</dt>
              <dd>{strength.sameRashi.map(({ name: other }) => planetName(other)).join(", ") || "None"}</dd>
            </div>
            <div>
              <dt>Incoming full aspects</dt>
              <dd>{strength.incoming.map(({ planet, number }) => `${planetName(planet)} (${number})`).join(", ") || "None under supported rules"}</dd>
            </div>
            <div>
              <dt>Outgoing full aspects</dt>
              <dd>{strength.aspects?.map(({ bhava, number }) => `Aspect ${number} to Bhava ${bhava}`).join(", ") ?? "Rule unavailable"}</dd>
            </div>
            <div><dt>Sign exchange</dt><dd>{strength.exchange ? planetName(strength.exchange) : "None found"}</dd></div>
          </dl>
        ) : <p>Planetary position unavailable.</p>}
      </article>
    );
  }

  return (
    <section className="student-strength" aria-labelledby="student-strength-heading">
      <div className="student-learning-intro">
        <div>
          <h2 id="student-strength-heading">Threefold Strength Analysis</h2>
          <p>Select a Bhava and a Karaka to study all three strengths in the selected chart.</p>
        </div>
      </div>
      <div className="student-strength-pickers">
        <label className="student-learning-planet-picker">
          Bhava
          <select value={bhava} onChange={(event) => onSelectionChange({
            ...selection, bhava: BHAVA_NUMBERS[event.target.selectedIndex],
          })}>
            {BHAVA_NUMBERS.map((number) => (
              <option key={number} value={number}>
                {number === 1 ? "Lagna Bhava (1st)" : `${number}${number === 2 ? "nd" : number === 3 ? "rd" : "th"} Bhava`}
              </option>
            ))}
          </select>
        </label>
        <label className="student-learning-planet-picker">
          Karaka
          <select value={karaka} onChange={(event) => onSelectionChange({ ...selection, karaka: event.target.value })}>
            {PRACTICE_PLANETS.map((name) => (
              <option key={name} value={name}>{formatPlanetName(name, "sanskrit")}</option>
            ))}
          </select>
        </label>
        <button className="student-learning-apply" type="button" aria-controls="student-learning-chart" onClick={onShowEvidence}>
          Show Evidence on Chart <ArrowUpRight size={18} aria-hidden="true" />
        </button>
      </div>
      <p className="student-learning-visually-hidden" role="status">
        Showing Bhava {bhava} with {formatPlanetName(karaka, "sanskrit")} as Karaka.
      </p>
      <div className="student-strength-grid">
        <article className="student-learning-details">
          <h3>Bhava Bala</h3>
          <h4>{rashiName(house.rasiIndex)} · {bhava === 1 ? "Lagna Bhava (1st)" : `Bhava ${bhava}`}</h4>
          <dl>
            <div>
              <dt>Planets in this Bhava</dt>
              <dd>{house.occupants.length ? (
                <ul>{house.occupants.map(({ name }) => (
                  <li key={name}>{planetName(name)} · {NATURE_LABELS[result.planets.get(name)!.nature]}</li>
                ))}</ul>
              ) : "No planets"}</dd>
            </div>
            <div>
              <dt>Incoming full Graha Drishtis</dt>
              <dd>{house.aspects.length ? (
                <ul>{house.aspects.map(({ planet, number }) => (
                  <li key={planet}>{planetName(planet)} · Aspect {number} · {NATURE_LABELS[result.planets.get(planet)!.nature]}</li>
                ))}</ul>
              ) : "No full aspects from Sun through Saturn."}</dd>
            </div>
            <div>
              <dt>Bhava lord</dt>
              <dd>{planetName(house.lordName)} · {house.lordRasiIndex === undefined
                ? "Placement unavailable"
                : `${rashiName(house.lordRasiIndex)} · Bhava ${house.lordBhava}`}</dd>
            </div>
          </dl>
          <small>+ and − mark natural planetary nature. Rahu and Ketu aspect rules are pending.</small>
        </article>
        {renderPlanet("Karaka Bala", result.planets.get(karaka)!)}
        {renderPlanet("Bhava Lord Bala", result.planets.get(house.lordName)!)}
      </div>
      <div className="student-strength-review student-learning-details">
        <h3>Review</h3>
        <h4>Bhava lord and Karaka connections</h4>
        {result.lordConnections.length ? (
          <ul>{result.lordConnections.map(({ lord, karaka: connectedKaraka, relation }) => (
            <li key={relation}>
              {lord === connectedKaraka ? planetName(lord) : `${planetName(lord)} / ${planetName(connectedKaraka)}`} · {relation}
            </li>
          ))}</ul>
        ) : <p>No connection found under the supported same-sign, full-aspect and exchange rules.</p>}
        <h4>Planets and their roles</h4>
        <ul>{[...result.planets.values()].map(({ name, roles }) => (
          <li key={name}><b>{planetName(name)}</b> · {roles.join(" · ")}</li>
        ))}</ul>
        <h4>Bhava influences</h4>
        <p>{[
          observations.benefics.length > 0 && `Natural benefic influence from ${observations.benefics.map(planetName).join(", ")}`,
          observations.malefics.length > 0 && `Natural malefic influence from ${observations.malefics.map(planetName).join(", ")}`,
          observations.conditional.length > 0 && `Classification pending for ${observations.conditional.map(planetName).join(", ")}`,
        ].filter(Boolean).join(" · ") || "No occupants or incoming full aspects under the supported rules."}</p>
        <h4>Interpretation guidance</h4>
        <ul>{REVIEW_GUIDANCE.map((point) => <li key={point}>{point}</li>)}</ul>
        <p>Use each planet once when weighing the observations, even when it has several roles.</p>
      </div>
    </section>
  );
}
