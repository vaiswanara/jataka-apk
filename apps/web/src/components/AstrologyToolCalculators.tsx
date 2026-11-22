import { useState, type FormEvent, type ReactNode } from "react";
import { NAKSHATRAS } from "../lib/bala";
import { RASHI_NAMES } from "../lib/jataka";
import { formatPlanetName, formatRashiName, readAppSettings } from "../lib/settings";
import {
  calculateToolTara, formatAngle, longitudeToRashi, nakshatraAt, rashiToLongitude, vimshottariBalanceAt,
} from "../lib/astrologyTools";
import ToolCalculationResult, { type ToolResult } from "./ToolCalculationResult";

const decimal = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 6 });

function CalculationForm({ children, calculate }: {
  children: ReactNode;
  calculate: (form: FormData) => ToolResult;
}) {
  const [result, setResult] = useState<ToolResult>();
  const [error, setError] = useState("");

  function clear() {
    setResult(undefined);
    setError("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clear();
    try {
      setResult(calculate(new FormData(event.currentTarget)));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not complete the calculation.");
    }
  }

  return (
    <>
      <form className="tools-form" onSubmit={submit} onChange={clear}>
        {children}
        <div className="tools-actions"><button className="student-learning-apply" type="submit">Calculate</button></div>
      </form>
      {error && <p className="student-learning-source-error" role="alert">{error}</p>}
      <ToolCalculationResult result={result} />
    </>
  );
}

function readNumber(form: FormData, field: string) {
  const value = form.get(field);
  return typeof value === "string" && value !== "" ? Number(value) : NaN;
}

function readAngle(form: FormData) {
  return { degrees: readNumber(form, "degrees"), minutes: readNumber(form, "minutes"), seconds: readNumber(form, "seconds") };
}

function readRashiPosition(form: FormData, naming: ReturnType<typeof readAppSettings>["rashiNaming"]) {
  const rashi = readNumber(form, "rashi");
  const { degrees, minutes, seconds } = readAngle(form);
  const longitude = rashiToLongitude(rashi, { degrees, minutes, seconds });
  const step = {
    title: "Find the zodiac longitude",
    calculation: `(${rashi} × 30°) + ${degrees}° ${minutes}′ ${seconds}″ = ${formatAngle(longitude)}`,
    explanation: `${rashi} complete signs come before ${formatRashiName(rashi, naming)}. Each sign spans 30°.`,
  };
  return { longitude, step };
}

function AngleFields({ absolute = false }: { absolute?: boolean }) {
  const [settings] = useState(readAppSettings);
  return (
    <>
      {!absolute && (
        <label>
          Rashi
          <select name="rashi" defaultValue="" required>
            <option value="" disabled>Select a Rashi</option>
            {RASHI_NAMES.map(({ english }, index) => (
              <option key={english} value={index}>{formatRashiName(index, settings.rashiNaming)}</option>
            ))}
          </select>
        </label>
      )}
      <div className="tools-field-grid">
        <label>Degrees<input type="number" name="degrees" min="0" max={absolute ? 360 : 29} step="1" required /></label>
        <label>Arcminutes<input type="number" name="minutes" min="0" max="59" step="1" defaultValue="0" required /></label>
        <label>Arcseconds<input type="number" name="seconds" min="0" max="59" step="1" defaultValue="0" required /></label>
      </div>
    </>
  );
}

export function NakshatraPadaTool() {
  const [settings] = useState(readAppSettings);
  return (
    <div className="tools-converter-content">
      <p>Enter a sidereal position within a Rashi to find its Nakshatra and Pada.</p>
      <CalculationForm calculate={(form) => {
        const { longitude, step } = readRashiPosition(form, settings.rashiNaming);
        const result = nakshatraAt(longitude);
        return {
          title: "Nakshatra and Pada",
          value: `${result.name} · Pada ${result.pada}`,
          steps: [
            step,
            {
              title: "Count the Nakshatras",
              calculation: `${formatAngle(longitude)} ÷ 13° 20′ gives ${result.index} complete spans. ${result.index} + 1 = Nakshatra ${result.index + 1} (${result.name}).`,
            },
            {
              title: "Find the position inside the Nakshatra",
              calculation: `${formatAngle(longitude)} − ${formatAngle(result.start)} = ${formatAngle(result.elapsed)}`,
              explanation: `Subtract the start of ${result.name}.`,
            },
            {
              title: "Count the Padas",
              calculation: `${formatAngle(result.elapsed)} ÷ 3° 20′ gives ${result.pada - 1} complete spans. ${result.pada - 1} + 1 = Pada ${result.pada}.`,
              explanation: `This Pada runs from ${formatAngle(result.padaStart)} to just before ${formatAngle(result.padaEnd)}.`,
            },
          ],
        };
      }}>
        <AngleFields />
      </CalculationForm>
    </div>
  );
}

export function LongitudeTool() {
  const [reverse, setReverse] = useState(false);
  const [settings] = useState(readAppSettings);
  return (
    <div className="tools-converter-content">
      <div className="student-learning-modes" role="group" aria-label="Longitude conversion direction">
        <button type="button" aria-pressed={!reverse} onClick={() => setReverse(false)}>Rashi → Longitude</button>
        <button type="button" aria-pressed={reverse} onClick={() => setReverse(true)}>Longitude → Rashi</button>
      </div>
      <CalculationForm key={String(reverse)} calculate={(form) => {
        if (reverse) {
          const { rashi, longitude, entered, withinRashi } = longitudeToRashi(readAngle(form));
          const sign = formatRashiName(rashi, settings.rashiNaming);
          return {
            title: "Position within the Rashi",
            value: `${sign} · ${formatAngle(withinRashi)}`,
            steps: [
              ...(longitude !== entered ? [{ title: "Return to the start of the zodiac", calculation: "360° = 0°" }] : []),
              {
                title: "Find the Rashi",
                calculation: `${formatAngle(longitude)} ÷ 30° gives ${rashi} complete signs. ${rashi} + 1 = Rashi ${rashi + 1} (${sign}).`,
              },
              {
                title: "Find the position inside the Rashi",
                calculation: `${formatAngle(longitude)} − (${rashi} × 30°) = ${formatAngle(withinRashi)}`,
              },
            ],
          };
        }
        const { longitude, step } = readRashiPosition(form, settings.rashiNaming);
        return {
          title: "Zodiac longitude",
          value: formatAngle(longitude),
          steps: [
            step,
          ],
        };
      }}>
        <AngleFields absolute={reverse} />
      </CalculationForm>
    </div>
  );
}

export function TaraBalaTool() {
  return (
    <div className="tools-converter-content">
      <p>Count from the birth Nakshatra to the day’s Nakshatra, starting at 1.</p>
      <CalculationForm calculate={(form) => {
        const birth = readNumber(form, "birth");
        const day = readNumber(form, "day");
        const tara = calculateToolTara(birth, day);
        return {
          title: "Tara Bala",
          value: `${tara.name} · ${tara.isGood ? "Favourable" : "Unfavourable"}`,
          steps: [
            {
              title: "Count from the birth Nakshatra",
              calculation: day >= birth
                ? `${day + 1} − ${birth + 1} + 1 = ${tara.count} Nakshatras`
                : `(27 − ${birth + 1}) + ${day + 1} + 1 = ${tara.count} Nakshatras`,
              explanation: `Start at ${NAKSHATRAS[birth]} (No. ${birth + 1}) and count it as 1. Stop at ${NAKSHATRAS[day]} (No. ${day + 1}).${day < birth ? " Continue from Revati to Ashwini when the count wraps." : ""}`,
            },
            {
              title: "Find the position in the nine-Tara cycle",
              calculation: `${tara.count} − (${tara.group - 1} × 9) = ${tara.position}`,
              explanation: `Remove ${tara.group - 1} complete groups of nine. Position ${tara.position} is ${tara.name}.`,
            },
          ],
        };
      }}>
        <div className="tools-field-grid">
          {[["birth", "Birth Nakshatra"], ["day", "Day Nakshatra"]].map(([field, label]) => (
            <label key={field}>
              {label}
              <select name={field} defaultValue="" required>
                <option value="" disabled>Select a Nakshatra</option>
                {NAKSHATRAS.map((name, index) => <option key={name} value={index}>{name}</option>)}
              </select>
            </label>
          ))}
        </div>
      </CalculationForm>
    </div>
  );
}

export function VimshottariBalanceTool() {
  const [settings] = useState(readAppSettings);
  return (
    <div className="tools-converter-content">
      <p>Enter the Moon’s sidereal position at birth to find the remaining Mahadasha.</p>
      <CalculationForm calculate={(form) => {
        const { longitude, step } = readRashiPosition(form, settings.rashiNaming);
        const result = vimshottariBalanceAt(longitude);
        const { nakshatra, lord, years, months, days } = result;
        return {
          title: `${formatPlanetName(lord.name, settings.planetNaming)} Mahadasha balance at birth`,
          value: `Approximately ${years} y ${months} m ${days} d`,
          steps: [
            step,
            {
              title: "Identify the birth Mahadasha",
              calculation: `${nakshatra.name}, Pada ${nakshatra.pada} → ${formatPlanetName(lord.name, settings.planetNaming)} → ${lord.years} years`,
            },
            {
              title: "Find the Nakshatra arc remaining",
              calculation: `${formatAngle(nakshatra.end)} − ${formatAngle(longitude)} = ${formatAngle(nakshatra.remaining)}`,
              explanation: `Subtract the Moon’s longitude from the end of ${nakshatra.name}.`,
            },
            {
              title: "Apply the remaining fraction to the Mahadasha",
              calculation: `${lord.years} years × (${formatAngle(nakshatra.remaining)} ÷ 13° 20′) ≈ ${decimal.format(result.remainingYears)} years`,
              explanation: `In years, months and days, this is approximately ${years} years, ${months} months and ${days} days.`,
            },
          ],
        };
      }}>
        <AngleFields />
      </CalculationForm>
    </div>
  );
}
