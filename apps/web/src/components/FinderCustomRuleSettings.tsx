import { useMemo, useState, type FormEvent } from "react";
import { formatRuleToFormula, parseBulkCustomRules } from "../lib/customRuleParser";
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
  defaultOpen?: boolean;
  savedListBelow?: boolean;
  ruleStatuses?: Record<string, "pass" | "fail">;
  selectedRuleIds?: string[];
  onChangeSelectedRuleIds?: (ids: string[]) => void;
  titlePrefix?: string;
};

function newClause(): CustomClause {
  return { field: "tithi", value: customField("tithi").options[0].key, negate: false };
}

function newGroup(): CustomGroup {
  return { mode: "all", clauses: [newClause()] };
}

export default function FinderCustomRuleSettings({ rules, event, date, placeLabel, onSave, onPreview,
  fieldGroups = CUSTOM_FIELD_GROUPS, chartOptions, previewNote = "Uses this location and the birth details entered in the Finder.",
  extraAction, defaultOpen, savedListBelow, ruleStatuses, selectedRuleIds, onChangeSelectedRuleIds, titlePrefix = "",
}: Props) {
  const [draft, setDraft] = useState<FinderCustomRule>();
  const [clauseCategories, setClauseCategories] = useState<Record<string, string>>({});
  const [fieldQuery, setFieldQuery] = useState("");
  const [listQuery, setListQuery] = useState("");
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickText, setQuickText] = useState("");
  const [editingFormulaRuleId, setEditingFormulaRuleId] = useState<string | null>(null);
  const [formulaCopyMsg, setFormulaCopyMsg] = useState("");
  const [testDate, setTestDate] = useState(date);
  const [time, setTime] = useState("12:00");
  const [preview, setPreview] = useState<Preview>();
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState("");
  const isRuleChecked = (rule: FinderCustomRule) =>
    selectedRuleIds ? selectedRuleIds.includes(rule.id) : rule.events.includes(event);
  const enabledCount = rules.filter(isRuleChecked).length;
  const needsTime = draft && customRuleNeedsTime(draft);
  const quickParsed = useMemo(
    () => (quickOpen && quickText.trim()
      ? parseBulkCustomRules(
          quickText,
          event,
          rules.filter((r) => r.id !== editingFormulaRuleId).map((r) => r.name),
        )
      : null),
    [quickOpen, quickText, event, rules, editingFormulaRuleId],
  );

  const quickTemplates: readonly { label: string; clause: CustomClause }[] = [
    { label: "Lord in House", clause: { field: "bhava:lord_placement:2:require", value: 6, negate: false } },
    { label: "Planet in House", clause: { field: "bhava:placement:Saturn:require", value: 6, negate: false } },
    { label: "Lord in Rashi", clause: { field: "bhava:lord_rashi:1:require", value: 1, negate: false } },
    { label: "Planet in Rashi", clause: { field: "bhava:rashi:Jupiter:require", value: 4, negate: false } },
    { label: "Lord Strong", clause: { field: "classical:strength:lord-strong", value: 1, negate: false } },
    { label: "Lord Weak", clause: { field: "classical:strength:lord-weak", value: 2, negate: false } },
    { label: "Planet Assoc", clause: { field: "classical:planet-assoc:Moon", value: "Rahu", negate: false } },
    { label: "Dasha MD Lord", clause: { field: "dasha:md:lord", value: 7, negate: false } },
  ];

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

  const savedListBlock = rules.length > 0 && (() => {
    const q = listQuery.trim().toLowerCase();
    const visibleRules = q
      ? rules.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          (r.note?.toLowerCase().includes(q) ?? false),
      )
      : rules;

    const listBody = (
      <>
        {savedListBelow && (
          <div className="rs-saved-tools">
            <input
              type="search"
              className="rs-saved-search"
              placeholder="Search saved conditions..."
              value={listQuery}
              onChange={(e) => setListQuery(e.target.value)}
            />
            <button
              type="button"
              className="finder-save-button rs-btn-select"
              disabled={Boolean(draft)}
              onClick={() => {
                if (onChangeSelectedRuleIds) {
                  onChangeSelectedRuleIds(rules.map((r) => r.id));
                } else {
                  const next = rules.map((item) =>
                    item.events.includes(event) ? item : { ...item, events: [...item.events, event] },
                  );
                  persist(next);
                }
              }}
            >
              Select All
            </button>
            <button
              type="button"
              className="finder-save-button"
              disabled={Boolean(draft) || enabledCount === 0}
              onClick={() => {
                if (onChangeSelectedRuleIds) {
                  onChangeSelectedRuleIds([]);
                } else {
                  const next = rules.map((item) => ({
                    ...item,
                    events: item.events.filter((id) => id !== event),
                  }));
                  persist(next);
                }
              }}
            >
              Unselect All
            </button>
            {enabledCount > 0 && (
              <button
                type="button"
                className="finder-save-button rs-btn-danger"
                disabled={Boolean(draft)}
                onClick={() => {
                  if (window.confirm(`Delete ${enabledCount} selected custom condition${enabledCount === 1 ? "" : "s"}? This cannot be undone.`)) {
                    const remaining = rules.filter((rule) => !isRuleChecked(rule));
                    persist(remaining);
                    onChangeSelectedRuleIds?.([]);
                  }
                }}
              >
                Delete Selected ({enabledCount})
              </button>
            )}
          </div>
        )}
        <ul className="finder-custom-list">
          {visibleRules.map((rule) => {
            const st = ruleStatuses?.[rule.id];
            const checked = isRuleChecked(rule);
            return (
              <li key={rule.id}>
                <label>
                  <input type="checkbox" disabled={Boolean(draft)} checked={checked} onChange={(e) => {
                    if (onChangeSelectedRuleIds) {
                      const base = selectedRuleIds ?? rules.filter((r) => r.events.includes(event)).map((r) => r.id);
                      const nextIds = e.target.checked
                        ? Array.from(new Set([...base, rule.id]))
                        : base.filter((id) => id !== rule.id);
                      if (e.target.checked && !rule.events.includes(event)) {
                        persist(rules.map((item) => item.id === rule.id ? { ...item, events: [...item.events, event] } : item));
                      }
                      onChangeSelectedRuleIds(nextIds);
                    } else {
                      const events = e.target.checked ? [...rule.events, event] : rule.events.filter((id) => id !== event);
                      persist(rules.map((item) => item.id === rule.id ? { ...item, events } : item));
                    }
                  }} />
                  <span className="rs-rule-text">
                    <strong>{rule.name}</strong>
                    {rule.note && <span className="rs-rule-note"> ({rule.note})</span>}
                  </span>
                </label>
                <div className="rs-rule-actions">
                  {st && (
                    <span className={`ja-status-badge ${st}`}>
                      {st === "pass" ? "PASS" : "FAIL"}
                    </span>
                  )}
                  <button type="button" className="finder-save-button rs-btn-edit" disabled={Boolean(draft)} onClick={() => {
                    setTestDate(date);
                    setFieldQuery("");
                    change(rule);
                  }}>Edit</button>
                  {(() => {
                    const formulaText = formatRuleToFormula(rule);
                    if (!formulaText) return null;
                    return (
                      <button
                        type="button"
                        className="finder-save-button rs-btn-formula"
                        disabled={Boolean(draft)}
                        title="Open and edit this rule in Quick Formula"
                        onClick={() => {
                          const line = rule.name && rule.name !== formulaText ? `${rule.name} | ${formulaText}` : formulaText;
                          setEditingFormulaRuleId(rule.id);
                          setQuickText(line);
                          setQuickOpen(true);
                        }}
                      >
                        Formula
                      </button>
                    );
                  })()}
                  <button type="button" className="finder-save-button rs-btn-clone" disabled={Boolean(draft)} onClick={() => {
                    setTestDate(date);
                    setFieldQuery("");
                    change({
                      ...JSON.parse(JSON.stringify(rule)) as FinderCustomRule,
                      id: crypto.randomUUID?.() ?? `rule-${Date.now()}-${Math.random()}`,
                      name: `${rule.name.slice(0, 72)} (Copy)`,
                      events: rule.events.includes(event) ? rule.events : [...rule.events, event],
                    });
                  }}>Clone</button>
                </div>
              </li>
            );
          })}
        </ul>
      </>
    );

    if (savedListBelow) {
      return (
        <details className="rs-saved-section rs-saved-details" open>
          <summary className="rs-saved-summary">
            <span>Saved Custom Conditions ({rules.length})</span>
            <span className="rs-saved-count">{enabledCount} selected</span>
          </summary>
          {listBody}
        </details>
      );
    }

    return <div>{listBody}</div>;
  })();

  const bodyContent = (
    <>
      {!draft && <div className="finder-save-toolbar rs-action-bar">
        <button type="button" className="finder-save-button rs-btn-primary" onClick={() => {
          setTestDate(date);
          setFieldQuery("");
          setFormulaCopyMsg("");
          change({ id: crypto.randomUUID?.() ?? `rule-${Date.now()}-${Math.random()}`, name: "", groups: [newGroup()], events: [event] });
        }}>+ Add Condition</button>
        <button type="button" className={`finder-save-button rs-btn-formula${quickOpen ? " rs-btn-active" : ""}`} onClick={() => {
          setEditingFormulaRuleId(null);
          setFormulaCopyMsg("");
          if (quickOpen) setQuickText("");
          setQuickOpen((v) => !v);
        }}>
          {quickOpen ? "Close Quick Formula" : "Quick Formula / Bulk"}
        </button>
        {rules.length > 0 && (
          <button
            type="button"
            className="finder-save-button rs-btn-edit"
            title="Copy all selected condition formulas as plain text (Name | Formula)"
            onClick={async () => {
              const targetRules = enabledCount > 0 ? rules.filter(isRuleChecked) : rules;
              const lines = targetRules
                .map((r) => {
                  const formula = formatRuleToFormula(r);
                  if (!formula) return null;
                  return r.name && r.name !== formula ? `${r.name} | ${formula}` : formula;
                })
                .filter((line): line is string => Boolean(line));
              if (lines.length === 0) {
                setFormulaCopyMsg("No shorthand-compatible formulas found in the selected rules.");
                return;
              }
              const text = lines.join("\n");
              try {
                await navigator.clipboard.writeText(text);
                setFormulaCopyMsg(`Copied ${lines.length} plain-text formula(s) to clipboard! Paste into Quick Formula / Bulk to import anywhere.`);
              } catch {
                window.prompt(`Copy ${lines.length} formula(s):`, text);
                setFormulaCopyMsg(`Prepared ${lines.length} plain-text formula(s).`);
              }
            }}
          >
            Copy All Formulas
          </button>
        )}
        {!savedListBelow && enabledCount > 0 && <button type="button" className="finder-save-button rs-btn-danger" onClick={() => {
          if (window.confirm(`Delete ${enabledCount} selected custom condition${enabledCount === 1 ? "" : "s"}? This cannot be undone.`)) {
            persist(rules.filter((rule) => !rule.events.includes(event)));
          }
        }}>Delete Selected ({enabledCount})</button>}
        {extraAction && <button type="button" className="finder-save-button"
          onClick={extraAction.onClick}>{extraAction.label}</button>}
      </div>}
      {!draft && formulaCopyMsg && (
        <p style={{ margin: "0.35rem 0 0", fontSize: "0.8rem", color: "#15803d", fontWeight: 500 }}>
          {formulaCopyMsg}
        </p>
      )}
      {!draft && quickOpen && <div className="finder-custom-editor" style={{ marginTop: "0.5rem" }}>
        {editingFormulaRuleId && (
          <p style={{ margin: "0 0 0.35rem", fontSize: "0.82rem", fontWeight: 600 }}>
            Editing saved rule in Quick Formula (<code>Name | Formula</code>):
          </p>
        )}
        <p style={{ margin: "0 0 0.35rem", fontSize: "0.82rem" }}>
          <strong>Shorthand:</strong> Planets <code>Su, Ch, Ku, Bu, Gu, Sk, Sa, Ra, Ke</code> · Houses <code>H1..H12</code> · Rashis <code>R1..R12</code> · Lords <code>L1..L12</code> · Ops <code>in, notin, aspects, notaspects, conjunct, noconjunct, from Ch in, is Strong/Weak/Own/Exalted/Debilitated/GF/F/N/E/GE/NatFriend/NatNeutral/NatEnemy, AND, OR</code> · Chart prefix <code>D9:</code> / <code>T1:</code>.
        </p>
        <p style={{ margin: "0 0 0.35rem", fontSize: "0.78rem" }}>
          One rule per line: <code>Formula</code> or <code>Name | Formula</code> or <code>ID | Name | Formula</code> (also supports Tab-separated paste from Excel).
        </p>
        <textarea
          rows={5}
          style={{ width: "100%", fontFamily: "monospace", fontSize: "0.82rem", padding: "0.45rem", boxSizing: "border-box" }}
          placeholder={"Wealth-Debt | L2 in H6\nSa in H6 AND Ku notin H8\nD9: Sk in R12 OR Gu aspects H7\nDP01 | Saturn in 6th | Sa in H6"}
          value={quickText}
          onChange={(e) => setQuickText(e.target.value)}
        />
        {quickParsed && <div style={{ fontSize: "0.8rem", marginTop: "0.3rem" }}>
          <span>Ready to import: <strong>{quickParsed.rules.length}</strong> rule(s)</span>
          {quickParsed.errors.length > 0 && (
            <ul className="finder-error" style={{ margin: "0.25rem 0 0", paddingLeft: "1.1rem" }}>
              {quickParsed.errors.slice(0, 5).map((err) => (
                <li key={err.line}>Line {err.line}: {err.message}</li>
              ))}
            </ul>
          )}
        </div>}
        <div className="finder-save-toolbar" style={{ marginTop: "0.45rem" }}>
          <button
            type="button"
            className="finder-save-button rs-btn-primary"
            disabled={
              !quickParsed
              || quickParsed.rules.length === 0
              || (Boolean(editingFormulaRuleId) && (quickParsed.rules.length !== 1 || quickParsed.errors.length > 0))
            }
            onClick={() => {
              if (!quickParsed || quickParsed.rules.length === 0) return;
              if (editingFormulaRuleId) {
                if (quickParsed.rules.length !== 1 || quickParsed.errors.length > 0) return;
                const updated = quickParsed.rules[0];
                persist(
                  rules.map((r) =>
                    r.id === editingFormulaRuleId
                      ? { ...r, name: updated.name, groups: updated.groups }
                      : r,
                  ),
                );
                setEditingFormulaRuleId(null);
              } else {
                persist([...rules, ...quickParsed.rules]);
              }
              setQuickText("");
              setQuickOpen(false);
            }}
          >
            {editingFormulaRuleId ? "Update Rule" : `Import ${quickParsed?.rules.length ?? 0} Rule(s)`}
          </button>
          <button type="button" className="finder-save-button" onClick={() => { setEditingFormulaRuleId(null); setQuickText(""); setQuickOpen(false); }}>
            Cancel
          </button>
        </div>
      </div>}
      {!savedListBelow && savedListBlock}
      {draft && <form className="finder-custom-editor" onSubmit={save}>
        <fieldset className="finder-custom-form" disabled={testing}>
          <div className="rs-name-ref-row">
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
          </div>
        <p>Every group must pass. Choose how checks within each group are combined.</p>
        <div className="rs-templates-bar">
          <span className="rs-templates-label">Quick Templates:</span>
          {quickTemplates.map((tpl, tplIndex) => (
            <button
              key={tpl.label}
              type="button"
              className={`finder-save-button rs-template-btn rs-tpl-${tplIndex % 6}`}
              onClick={() => {
                const firstGroup = draft.groups[0];
                if (!firstGroup) return;
                const isDefaultSingle = firstGroup.clauses.length === 1 && firstGroup.clauses[0].field === "tithi";
                changeGroup(0, {
                  ...firstGroup,
                  clauses: isDefaultSingle ? [tpl.clause] : [...firstGroup.clauses, tpl.clause],
                });
              }}
            >
              + {tpl.label}
            </button>
          ))}
        </div>
        <label style={{ marginBottom: "0.45rem" }}>Filter Check Fields
          <input
            type="search"
            placeholder="Type to filter conditions (e.g. Strong, Rashi, Dasha, 6th Lord)..."
            value={fieldQuery}
            onChange={(e) => setFieldQuery(e.target.value)}
          />
        </label>
        {draft.groups.map((group, index) => {
          const firstClause = group.clauses[0];
          const firstCatKey = `${index}-0`;
          const firstDefaultCat = firstClause
            ? (fieldGroups.find(({ fields }) => fields.some((f) => f.key === firstClause.field))?.title ?? fieldGroups[0]?.title ?? "")
            : "";
          const firstSelectedCat = clauseCategories[firstCatKey] ?? firstDefaultCat;
          const lastClauseIdx = group.clauses.length - 1;
          const lastClause = group.clauses[lastClauseIdx];

          return (
            <fieldset className="finder-custom-group" key={index}>
              <legend>Group {index + 1}</legend>
              <div className="rs-group-top-row">
                <label className="rs-match-field">Match
                  <select value={group.mode} onChange={(e) => changeGroup(index, { ...group, mode: e.target.value === "any" ? "any" : "all" })}>
                    <option value="all">All checks (AND)</option>
                    <option value="any">Any check (OR)</option>
                  </select>
                </label>
                {firstClause && (
                  <label className="rs-category-field">Category
                    <select value={firstSelectedCat} onChange={(e) => {
                      const nextCat = e.target.value;
                      setClauseCategories((prev) => ({ ...prev, [firstCatKey]: nextCat }));
                      if (nextCat !== "__all__") {
                        const firstField = fieldGroups.find(({ title }) => title === nextCat)?.fields[0];
                        if (firstField) changeClause(index, 0, { field: firstField.key, value: firstField.options[0].key, negate: false, chart: firstClause.chart });
                      }
                    }}>
                      <option value="__all__">All Categories</option>
                      {fieldGroups.map(({ title }) => <option key={title} value={title}>{title}</option>)}
                    </select>
                  </label>
                )}
              </div>
              {group.clauses.map((clause, clauseIndex) => {
                const field = customField(clause.field);
                const catKey = `${index}-${clauseIndex}`;
                const defaultCat = fieldGroups.find(({ fields }) => fields.some((f) => f.key === clause.field))?.title ?? fieldGroups[0]?.title ?? "";
                const selectedCat = clauseCategories[catKey] ?? defaultCat;
                const q = fieldQuery.trim().toLowerCase();
                const baseGroups = q
                  ? fieldGroups
                  : selectedCat === "__all__"
                    ? fieldGroups
                    : fieldGroups.filter(({ title }) => title === selectedCat);
                const visibleGroups = q
                  ? baseGroups
                    .map((g) => ({
                      ...g,
                      fields: g.fields.filter(
                        (f) =>
                          f.key === clause.field ||
                          f.label.toLowerCase().includes(q) ||
                          g.title.toLowerCase().includes(q),
                      ),
                    }))
                    .filter((g) => g.fields.length > 0)
                  : baseGroups;
                return (
                  <div className="finder-custom-clause rs-clause-row" key={clauseIndex}>
                    {clauseIndex > 0 && (
                      <label className="rs-clause-cat-inline">Category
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
                    )}
                    <label className="rs-check-field">Check {clauseIndex + 1}
                      <select value={clause.field} onChange={(e) => {
                        const choice = customField(e.target.value);
                        changeClause(index, clauseIndex, { field: choice.key, value: choice.options[0].key, negate: false });
                      }}>
                        {visibleGroups.map(({ title, fields }) => <optgroup key={title} label={title}>
                          {fields.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                        </optgroup>)}
                      </select>
                    </label>
                    {(field.bhava || field.chartScoped) && chartOptions && <label className="rs-chart-field">Chart
                      <select value={clause.chart ?? "D1"} onChange={(e) => {
                        changeClause(index, clauseIndex, { ...clause, chart: e.target.value as CustomChartKey });
                      }}>
                        {chartOptions.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                      </select>
                    </label>}
                    {!field.bhava && <label className="rs-comp-field">Comparison
                      <select value={clause.negate ? "not" : "is"} onChange={(e) => changeClause(index, clauseIndex, { ...clause, negate: e.target.value === "not" })}>
                        <option value="is">Is</option><option value="not">Is not</option>
                      </select>
                    </label>}
                    <label className="rs-value-field">{field.bhava ? "House" : field.chartScoped ? "Selection" : "Value"}
                      <select value={String(clause.value)} onChange={(e) => {
                        const value = field.options.find(({ key }) => String(key) === e.target.value)?.key;
                        if (value !== undefined) changeClause(index, clauseIndex, { ...clause, value });
                      }}>
                        {field.options.map(({ key, label }) => <option key={key} value={String(key)}>{label}</option>)}
                      </select>
                    </label>
                  </div>
                );
              })}
              <div className="finder-save-toolbar rs-group-actions-row">
                <button type="button" className="finder-save-button rs-btn-edit" onClick={() => changeGroup(index, { ...group, clauses: [...group.clauses, newClause()] })}>Add check</button>
                <button type="button" className="finder-save-button rs-btn-clone" disabled={!lastClause}
                  onClick={() => lastClause && changeGroup(index, { ...group, clauses: [...group.clauses, { ...lastClause }] })}>Clone check</button>
                <button type="button" className="finder-save-button rs-btn-danger" disabled={group.clauses.length === 1}
                  onClick={() => changeGroup(index, { ...group, clauses: group.clauses.slice(0, -1) })}>Remove check</button>
                <button type="button" className="finder-save-button rs-btn-danger" disabled={draft.groups.length === 1}
                  onClick={() => change({ ...draft, groups: draft.groups.filter((_, i) => i !== index) })}>Remove group</button>
              </div>
            </fieldset>
          );
        })}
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
    {savedListBelow && savedListBlock}
    {error && <p className="finder-error" role="alert">{error}</p>}
    </>
  );

  if (defaultOpen) {
    return (
      <div className="finder-condition-group finder-custom-rules rs-static-rules">
        <div className="rs-section-heading">
          <span>Custom Conditions</span>
          <span className="rs-saved-count">{enabledCount} enabled</span>
        </div>
        {bodyContent}
      </div>
    );
  }

  return (
    <details className="finder-condition-group finder-custom-rules">
      <summary>{titlePrefix}Custom Conditions <span>{enabledCount} enabled</span></summary>
      {bodyContent}
    </details>
  );
}

function statusLabel(status: boolean | null) {
  return status === null ? "Birth details needed" : status ? "Pass" : "Fail";
}
