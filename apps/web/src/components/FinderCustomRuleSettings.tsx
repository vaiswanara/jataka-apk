import { useState, type FormEvent } from "react";
import { CUSTOM_FIELD_GROUPS, customClauseLabel, customField, customRuleNeedsTime,
  type CustomChartKey, type CustomClause, type CustomGroup, type FinderCustomRule } from "../lib/sunriseCustomRules";
import type { SunriseEvent } from "../lib/sunriseEventRules";
import type { previewFinderCustomRule } from "../lib/sunriseMuhurtha";

type Preview = ReturnType<typeof previewFinderCustomRule>;
type Props = {
  rules: FinderCustomRule[];
  event: SunriseEvent;
  date: string;
  placeLabel: string;
  onSave: (rules: FinderCustomRule[]) => void;
  onPreview: (rule: FinderCustomRule, date: string, time: string) => Promise<Preview>;
  fieldGroups?: typeof CUSTOM_FIELD_GROUPS;
  chartOptions?: readonly { key: CustomChartKey; label: string }[];
  previewNote?: string;
  extraAction?: { label: string; onClick: () => void };
};

function newClause(): CustomClause {
  return { field: "tithi", value: customField("tithi").options[0].key, negate: false };
}

function newGroup(): CustomGroup {
  return { mode: "all", clauses: [newClause()] };
}

export default function FinderCustomRuleSettings({ rules, event, date, placeLabel, onSave, onPreview,
  fieldGroups = CUSTOM_FIELD_GROUPS, chartOptions, previewNote = "Uses this location and the birth details entered in the Finder.",
  extraAction,
}: Props) {
  const [draft, setDraft] = useState<FinderCustomRule>();
  const [clauseCategories, setClauseCategories] = useState<Record<string, string>>({});
  const [testDate, setTestDate] = useState(date);
  const [time, setTime] = useState("12:00");
  const [preview, setPreview] = useState<Preview>();
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState("");
  const enabledCount = rules.filter(({ events }) => events.includes(event)).length;
  const needsTime = draft && customRuleNeedsTime(draft);

  function change(next?: FinderCustomRule) {
    setDraft(next);
    setPreview(undefined);
    setError("");
  }

  function changeGroup(index: number, next: CustomGroup) {
    if (draft) change({ ...draft, groups: draft.groups.map((group, i) => i === index ? next : group) });
  }

  function changeClause(groupIndex: number, index: number, next: CustomClause) {
    const group = draft?.groups[groupIndex];
    if (group) changeGroup(groupIndex, { ...group, clauses: group.clauses.map((clause, i) => i === index ? next : clause) });
  }

  function persist(next: FinderCustomRule[]) {
    try {
      onSave(next);
      change(undefined);
    } catch {
      setError("Could not save custom conditions. Check browser storage and try again.");
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    const name = draft.name.trim();
    if (!name || rules.some((rule) => rule.id !== draft.id && rule.name.toLowerCase() === name.toLowerCase())) {
      setError(name ? "A custom condition already has this name." : "Enter a name for the condition.");
      return;
    }
    const saved = { ...draft, name };
    persist(rules.some(({ id }) => id === saved.id) ? rules.map((rule) => rule.id === saved.id ? saved : rule) : [...rules, saved]);
  }

  async function testRule() {
    if (!draft || testing) return;
    setTesting(true);
    setPreview(undefined);
    setError("");
    try {
      setPreview(await onPreview(draft, testDate, time));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not test this condition.");
    } finally {
      setTesting(false);
    }
  }

  return <details className="finder-condition-group finder-custom-rules">
    <summary>Custom Conditions <span>{enabledCount} enabled</span></summary>
    {!draft && <button type="button" className="finder-save-button" onClick={() => {
      setTestDate(date);
      change({ id: crypto.randomUUID?.() ?? `rule-${Date.now()}-${Math.random()}`, name: "", groups: [newGroup()], events: [event] });
    }}>Add Condition</button>}
    {!draft && extraAction && <button type="button" className="finder-save-button"
      onClick={extraAction.onClick}>{extraAction.label}</button>}
    {rules.length > 0 && <ul className="finder-custom-list">
      {rules.map((rule) => <li key={rule.id}>
        <label>
          <input type="checkbox" disabled={Boolean(draft)} checked={rule.events.includes(event)} onChange={(e) => {
            const events = e.target.checked ? [...rule.events, event] : rule.events.filter((id) => id !== event);
            persist(rules.map((item) => item.id === rule.id ? { ...item, events } : item));
          }} />
          {rule.name}{rule.note ? ` (${rule.note})` : ""}
        </label>
        <button type="button" className="finder-save-button" disabled={Boolean(draft)} onClick={() => {
          setTestDate(date);
          change(rule);
        }}>Edit</button>
      </li>)}
    </ul>}
    {draft && <form className="finder-custom-editor" onSubmit={save}>
      <fieldset className="finder-custom-form" disabled={testing}>
        <label>Condition name
          <input type="text" required maxLength={80} value={draft.name} onChange={(e) => change({ ...draft, name: e.target.value })} />
        </label>
        <label>Reference / Shloka Note (optional)
          <input
            type="text"
            maxLength={160}
            placeholder="e.g. BPHS Ch. 41, Sloka 12"
            value={draft.note ?? ""}
            onChange={(e) => change({ ...draft, note: e.target.value.trim() ? e.target.value : undefined })}
          />
        </label>
        <p>Every group must pass. Choose how checks within each group are combined.</p>
        {draft.groups.map((group, index) => <fieldset className="finder-custom-group" key={index}>
          <legend>Group {index + 1}</legend>
          <label>Match
            <select value={group.mode} onChange={(e) => changeGroup(index, { ...group, mode: e.target.value === "any" ? "any" : "all" })}>
              <option value="all">All checks (AND)</option>
              <option value="any">Any check (OR)</option>
            </select>
          </label>
          {group.clauses.map((clause, clauseIndex) => {
            const field = customField(clause.field);
            const catKey = `${index}-${clauseIndex}`;
            const defaultCat = fieldGroups.find(({ fields }) => fields.some((f) => f.key === clause.field))?.title ?? fieldGroups[0]?.title ?? "";
            const selectedCat = clauseCategories[catKey] ?? defaultCat;
            const visibleGroups = selectedCat === "__all__"
              ? fieldGroups
              : fieldGroups.filter(({ title }) => title === selectedCat);
            return <div className="finder-custom-clause" key={clauseIndex}>
              <label>Category
                <select value={selectedCat} onChange={(e) => {
                  const nextCat = e.target.value;
                  setClauseCategories((prev) => ({ ...prev, [catKey]: nextCat }));
                  if (nextCat !== "__all__") {
                    const firstField = fieldGroups.find(({ title }) => title === nextCat)?.fields[0];
                    if (firstField) changeClause(index, clauseIndex, { field: firstField.key, value: firstField.options[0].key, negate: false, chart: clause.chart });
                  }
                }}>
                  <option value="__all__">All Categories</option>
                  {fieldGroups.map(({ title }) => <option key={title} value={title}>{title}</option>)}
                </select>
              </label>
              <label>Check {clauseIndex + 1}
                <select value={clause.field} onChange={(e) => {
                  const choice = customField(e.target.value);
                  changeClause(index, clauseIndex, { field: choice.key, value: choice.options[0].key, negate: false });
                }}>
                  {visibleGroups.map(({ title, fields }) => <optgroup key={title} label={title}>
                    {fields.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                  </optgroup>)}
                </select>
              </label>
              {(field.bhava || field.chartScoped) && chartOptions && <label>Chart
                <select value={clause.chart ?? "D1"} onChange={(e) => {
                  changeClause(index, clauseIndex, { ...clause, chart: e.target.value as CustomChartKey });
                }}>
                  {chartOptions.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>}
              {!field.bhava && <label>Comparison
                <select value={clause.negate ? "not" : "is"} onChange={(e) => changeClause(index, clauseIndex, { ...clause, negate: e.target.value === "not" })}>
                  <option value="is">Is</option><option value="not">Is not</option>
                </select>
              </label>}
              <label>{field.bhava ? "House" : field.chartScoped ? "Selection" : "Value"}
                <select value={String(clause.value)} onChange={(e) => {
                  const value = field.options.find(({ key }) => String(key) === e.target.value)?.key;
                  if (value !== undefined) changeClause(index, clauseIndex, { ...clause, value });
                }}>
                  {field.options.map(({ key, label }) => <option key={key} value={String(key)}>{label}</option>)}
                </select>
              </label>
              <button type="button" className="finder-save-button" disabled={group.clauses.length === 1}
                onClick={() => changeGroup(index, { ...group, clauses: group.clauses.filter((_, i) => i !== clauseIndex) })}>Remove check</button>
            </div>;
          })}
          <div className="finder-save-toolbar">
            <button type="button" className="finder-save-button" onClick={() => changeGroup(index, { ...group, clauses: [...group.clauses, newClause()] })}>Add check</button>
            <button type="button" className="finder-save-button" disabled={draft.groups.length === 1}
              onClick={() => change({ ...draft, groups: draft.groups.filter((_, i) => i !== index) })}>Remove group</button>
          </div>
        </fieldset>)}
        <button type="button" className="finder-save-button" onClick={() => change({ ...draft, groups: [...draft.groups, newGroup()] })}>Add group</button>
        <fieldset className="finder-custom-group">
          <legend>Test at {placeLabel}</legend>
          <div className="finder-custom-test-fields">
            <label>Date<input type="date" value={testDate} onChange={(e) => { setTestDate(e.target.value); setPreview(undefined); setError(""); }} /></label>
            {needsTime && <label>Local time<input type="time" value={time} onChange={(e) => { setTime(e.target.value); setPreview(undefined); setError(""); }} /></label>}
            <button type="button" className="finder-save-button" disabled={!testDate || Boolean(needsTime && !time)}
              onClick={() => void testRule()}>{testing ? "Testing…" : "Test condition"}</button>
          </div>
          <p>{previewNote}</p>
          {preview && <div className="finder-custom-preview" role="status">
            <strong>{statusLabel(preview.status)}</strong>
            {preview.groups.map(({ status, results }, index) => <div key={index}>
              <p>Group {index + 1} · {statusLabel(status)}</p>
              <ul>{results.map(({ status, actual }, clauseIndex) => <li key={clauseIndex}>
                {customClauseLabel(draft.groups[index].clauses[clauseIndex])} · {statusLabel(status)}{actual && ` (actual: ${actual})`}
              </li>)}</ul>
            </div>)}
          </div>}
        </fieldset>
        <div className="finder-save-toolbar">
          <button type="submit" className="finder-save-button">Save condition</button>
          <button type="button" className="finder-save-button" onClick={() => change(undefined)}>Cancel</button>
          {rules.some(({ id }) => id === draft.id) && <button type="button" className="finder-save-button"
            onClick={() => { if (window.confirm(`Delete "${draft.name}" from all events?`)) persist(rules.filter(({ id }) => id !== draft.id)); }}>Delete</button>}
        </div>
      </fieldset>
    </form>}
    {error && <p className="finder-error" role="alert">{error}</p>}
  </details>;
}

function statusLabel(status: boolean | null) {
  return status === null ? "Birth details needed" : status ? "Pass" : "Fail";
}
