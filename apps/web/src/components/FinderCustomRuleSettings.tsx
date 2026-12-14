import { useMemo, useState, type FormEvent } from "react";
import { formatRuleToFormula, parseBulkCustomRules } from "../lib/customRuleParser";
import { CUSTOM_FIELD_GROUPS, customClauseLabel, customField, customRuleNeedsTime,
  type CustomChartKey, type CustomClause, type CustomGroup, type FinderCustomRule } from "../lib/sunriseCustomRules";
import type { ResultCardPolarity } from "../lib/jatakaExtendedConditions";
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
  getRulePolarity?: (ruleId: string) => ResultCardPolarity | "";
  onChangeRulePolarity?: (ruleId: string, polarity: ResultCardPolarity | "") => void;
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
  getRulePolarity, onChangeRulePolarity,
}: Props) {
  const [draft, setDraft] = useState<FinderCustomRule>();
  const [draftPolarity, setDraftPolarity] = useState<ResultCardPolarity | "">("");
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

  const hasVargaCharts = Boolean(chartOptions?.some((opt) => opt.key === "D9" || opt.key === "D10"));
  const quickTemplates: readonly { label: string; name: string; clause: CustomClause }[] = [
    { label: "Lord in House", name: "2nd Lord in 6th", clause: { field: "bhava:lord_placement:2:require", value: 6, negate: false } },
    { label: "Planet in House", name: "Saturn in 6th", clause: { field: "bhava:placement:Saturn:require", value: 6, negate: false } },
    { label: "Lord in Rashi", name: "Lagna Lord in Mesha", clause: { field: "bhava:lord_rashi:1:require", value: 1, negate: false } },
    { label: "Planet in Rashi", name: "Jupiter in Karkataka", clause: { field: "bhava:rashi:Jupiter:require", value: 4, negate: false } },
    { label: "Lord Strong", name: "Lagna Lord Strong", clause: { field: "classical:strength:lord-strong", value: 1, negate: false } },
    { label: "Planet Assoc", name: "Moon-Rahu Assoc", clause: { field: "classical:planet-assoc:Moon", value: "Rahu", negate: false } },
    ...(hasVargaCharts
      ? [
          { label: "D9: 7th Lord in 7th", name: "D9 7th Lord in 7th", clause: { field: "bhava:lord_placement:7:require", value: 7, negate: false, chart: "D9" as CustomChartKey } },
          { label: "D10: 10th Lord in 10th", name: "D10 10th Lord in 10th", clause: { field: "bhava:lord_placement:10:require", value: 10, negate: false, chart: "D10" as CustomChartKey } },
          { label: "D7: 5th Lord in 5th", name: "D7 5th Lord in 5th", clause: { field: "bhava:lord_placement:5:require", value: 5, negate: false, chart: "D7" as CustomChartKey } },
          { label: "D12: 9th Lord in 9th", name: "D12 9th Lord in 9th", clause: { field: "bhava:lord_placement:9:require", value: 9, negate: false, chart: "D12" as CustomChartKey } },
        ]
      : []),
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
    onChangeRulePolarity?.(saved.id, draftPolarity);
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
            const formulaText = formatRuleToFormula(rule);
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
                    {rule.events.includes("custom-match-bride" as any) && (
                      <span className="rs-rule-target-chip is-bride">Bride</span>
                    )}
                    {rule.events.includes("custom-match-groom" as any) && (
                      <span className="rs-rule-target-chip is-groom">Groom</span>
                    )}
                    {(rule.events.includes("marriage" as any) || rule.events.includes("custom-match-both" as any)) && (
                      <span className="rs-rule-target-chip is-both">Both</span>
                    )}
                    {rule.note && <span className="rs-rule-note"> ({rule.note})</span>}
                    {formulaText && formulaText !== rule.name && (
                      <code className="rs-rule-formula-chip">{formulaText}</code>
                    )}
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
                    setDraftPolarity(getRulePolarity?.(rule.id) ?? "");
                    change(rule);
                  }}>Edit</button>
                  {formulaText && (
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
                  )}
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
        <div className="rs-action-primary">
          <button type="button" className="finder-save-button rs-btn-primary" onClick={() => {
            setTestDate(date);
            setFieldQuery("");
            setFormulaCopyMsg("");
            setDraftPolarity("");
            change({ id: crypto.randomUUID?.() ?? `rule-${Date.now()}-${Math.random()}`, name: "", groups: [newGroup()], events: [event] });
          }}>+ New Condition</button>
          <button type="button" className={`finder-save-button rs-btn-formula${quickOpen ? " rs-btn-active" : ""}`} onClick={() => {
            setEditingFormulaRuleId(null);
            setFormulaCopyMsg("");
            if (quickOpen) setQuickText("");
            setQuickOpen((v) => !v);
          }}>
            {quickOpen ? "Close Formula" : "Quick Formula"}
          </button>
        </div>
        {(rules.length > 0 || (!savedListBelow && enabledCount > 0) || extraAction) && (
          <div className="rs-action-secondary">
            {rules.length > 0 && (
              <button
                type="button"
                className="finder-save-button rs-btn-subtle"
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
                    setFormulaCopyMsg(`Copied ${lines.length} plain-text formula(s) to clipboard! Paste into Quick Formula to import anywhere.`);
                  } catch {
                    window.prompt(`Copy ${lines.length} formula(s):`, text);
                    setFormulaCopyMsg(`Prepared ${lines.length} plain-text formula(s).`);
                  }
                }}
              >
                Copy All
              </button>
            )}
            {!savedListBelow && enabledCount > 0 && (
              <button type="button" className="finder-save-button rs-btn-danger" onClick={() => {
                if (window.confirm(`Delete ${enabledCount} selected custom condition${enabledCount === 1 ? "" : "s"}? This cannot be undone.`)) {
                  persist(rules.filter((rule) => !rule.events.includes(event)));
                }
              }}>Delete ({enabledCount})</button>
            )}
            {extraAction && (
              <button type="button" className="finder-save-button rs-btn-subtle" onClick={extraAction.onClick}>
                {extraAction.label}
              </button>
            )}
          </div>
        )}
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
            {onChangeRulePolarity && (
              <label>
                Polarity (Outcome Color)
                <select
                  value={draftPolarity}
                  onChange={(e) => setDraftPolarity(e.target.value as ResultCardPolarity | "")}
                >
                  <option value="">Not set (Ash background)</option>
                  <option value="favourable">Favourable — PASS: Green, FAIL: Yellow</option>
                  <option value="challenging">Challenging — PASS: Red, FAIL: Green</option>
                  <option value="neutral">Neutral — PASS / FAIL: Yellow</option>
                </select>
              </label>
            )}
          </div>
        <div className="rs-templates-bar">
          <span className="rs-templates-label">Starter Templates:</span>
          {quickTemplates.map((tpl, tplIndex) => (
            <button
              key={tpl.label}
              type="button"
              className={`finder-save-button rs-template-btn rs-tpl-${tplIndex % 6}`}
              onClick={() => {
                const firstGroup = draft.groups[0];
                if (!firstGroup) return;
                const isDefaultSingle = firstGroup.clauses.length === 1 && firstGroup.clauses[0].field === "tithi";
                const nextName = !draft.name.trim() ? tpl.name : draft.name;
                change({
                  ...draft,
                  name: nextName,
                  groups: draft.groups.map((g, gi) =>
                    gi === 0
                      ? { ...g, clauses: isDefaultSingle ? [tpl.clause] : [...g.clauses, tpl.clause] }
                      : g,
                  ),
                });
              }}
            >
              + {tpl.label}
            </button>
          ))}
        </div>
        <div className="rs-field-search-row">
          <input
            type="search"
            className="rs-field-search-input"
            placeholder="Search check fields (e.g. Strong, Rashi, Dasha, 6th Lord)..."
            value={fieldQuery}
            onChange={(e) => setFieldQuery(e.target.value)}
          />
        </div>
        {draft.groups.map((group, index) => {
          return (
            <fieldset className="finder-custom-group" key={index}>
              {draft.groups.length > 1 && <legend>Group {index + 1}</legend>}
              <div className="rs-group-top-row">
                <div className="rs-match-pills" role="group" aria-label="Group match mode">
                  <button
                    type="button"
                    className={`rs-match-pill${group.mode === "all" ? " active" : ""}`}
                    onClick={() => changeGroup(index, { ...group, mode: "all" })}
                  >
                    Match ALL (AND)
                  </button>
                  <button
                    type="button"
                    className={`rs-match-pill${group.mode === "any" ? " active" : ""}`}
                    onClick={() => changeGroup(index, { ...group, mode: "any" })}
                  >
                    Match ANY (OR)
                  </button>
                </div>
                {draft.groups.length > 1 && (
                  <button
                    type="button"
                    className="finder-save-button rs-btn-danger rs-btn-compact"
                    onClick={() => change({ ...draft, groups: draft.groups.filter((_, i) => i !== index) })}
                  >
                    × Remove Group
                  </button>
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
                  <div className="finder-custom-clause rs-clause-row rs-clause-sentence" key={clauseIndex}>
                    {clauseIndex > 0 && (
                      <span className={`rs-connector-badge ${group.mode}`}>
                        {group.mode === "all" ? "AND" : "OR"}
                      </span>
                    )}
                    {!q && (
                      <select
                        className="rs-clause-cat-select"
                        aria-label="Category"
                        value={selectedCat}
                        onChange={(e) => {
                          const nextCat = e.target.value;
                          setClauseCategories((prev) => ({ ...prev, [catKey]: nextCat }));
                          if (nextCat !== "__all__") {
                            const firstField = fieldGroups.find(({ title }) => title === nextCat)?.fields[0];
                            if (firstField) changeClause(index, clauseIndex, { field: firstField.key, value: firstField.options[0].key, negate: false, chart: clause.chart });
                          }
                        }}
                      >
                        <option value="__all__">All Categories</option>
                        {fieldGroups.map(({ title }) => <option key={title} value={title}>{title}</option>)}
                      </select>
                    )}
                    <select
                      className="rs-check-select"
                      aria-label={`Check ${clauseIndex + 1}`}
                      value={clause.field}
                      onChange={(e) => {
                        const choice = customField(e.target.value);
                        changeClause(index, clauseIndex, { field: choice.key, value: choice.options[0].key, negate: false });
                      }}
                    >
                      {visibleGroups.map(({ title, fields }) => <optgroup key={title} label={title}>
                        {fields.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                      </optgroup>)}
                    </select>
                    {(field.bhava || field.chartScoped) && chartOptions && (
                      <select
                        className="rs-chart-select"
                        aria-label="Chart"
                        value={clause.chart ?? "D1"}
                        onChange={(e) => {
                          changeClause(index, clauseIndex, { ...clause, chart: e.target.value as CustomChartKey });
                        }}
                      >
                        {chartOptions.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                      </select>
                    )}
                    {!field.bhava && (
                      <button
                        type="button"
                        className={`rs-negate-pill${clause.negate ? " is-not" : ""}`}
                        title="Click to toggle Is / Is not"
                        onClick={() => changeClause(index, clauseIndex, { ...clause, negate: !clause.negate })}
                      >
                        {clause.negate ? "Is not" : "Is"}
                      </button>
                    )}
                    <select
                      className="rs-value-select"
                      aria-label={field.bhava ? "House" : field.chartScoped ? "Selection" : "Value"}
                      value={String(clause.value)}
                      onChange={(e) => {
                        const value = field.options.find(({ key }) => String(key) === e.target.value)?.key;
                        if (value !== undefined) changeClause(index, clauseIndex, { ...clause, value });
                      }}
                    >
                      {field.options.map(({ key, label }) => <option key={key} value={String(key)}>{label}</option>)}
                    </select>
                    {group.clauses.length > 1 && (
                      <button
                        type="button"
                        className="rs-remove-clause-btn"
                        title="Remove this check"
                        aria-label="Remove check"
                        onClick={() => changeGroup(index, { ...group, clauses: group.clauses.filter((_, ci) => ci !== clauseIndex) })}
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
              <div className="finder-save-toolbar rs-group-actions-row">
                <button
                  type="button"
                  className="finder-save-button rs-btn-edit rs-btn-compact"
                  onClick={() => changeGroup(index, { ...group, clauses: [...group.clauses, newClause()] })}
                >
                  + {group.mode === "all" ? "AND" : "OR"}
                </button>
              </div>
            </fieldset>
          );
        })}
        <button
          type="button"
          className="finder-save-button rs-btn-subtle rs-btn-compact"
          onClick={() => change({ ...draft, groups: [...draft.groups, newGroup()] })}
        >
          + Add Group (AND)
        </button>
        <details className="finder-custom-group rs-test-details" open={Boolean(preview)}>
          <summary className="rs-test-summary">Test on Chart ({placeLabel})</summary>
          <div className="finder-custom-test-fields" style={{ marginTop: "0.55rem" }}>
            <label>Date<input type="date" value={testDate} onChange={(e) => { setTestDate(e.target.value); setPreview(undefined); setError(""); }} /></label>
            {needsTime && <label>Local time<input type="time" value={time} onChange={(e) => { setTime(e.target.value); setPreview(undefined); setError(""); }} /></label>}
            <button type="button" className="finder-save-button rs-btn-edit" disabled={!testDate || Boolean(needsTime && !time)}
              onClick={() => void testRule()}>{testing ? "Testing…" : "Test Condition"}</button>
          </div>
          <p className="rs-test-note">{previewNote}</p>
          {preview && <div className="finder-custom-preview" role="status">
            <strong>{statusLabel(preview.status)}</strong>
            {preview.groups.map(({ status, results }, index) => <div key={index}>
              <p>Group {index + 1} · {statusLabel(status)}</p>
              <ul>{results.map(({ status, actual }, clauseIndex) => <li key={clauseIndex}>
                {customClauseLabel(draft.groups[index].clauses[clauseIndex])} · {statusLabel(status)}{actual && ` (actual: ${actual})`}
              </li>)}</ul>
            </div>)}
          </div>}
        </details>
        <div className="finder-save-toolbar">
          <button type="submit" className="finder-save-button rs-btn-primary">Save Condition</button>
          <button type="button" className="finder-save-button" onClick={() => change(undefined)}>Cancel</button>
          {rules.some(({ id }) => id === draft.id) && <button type="button" className="finder-save-button rs-btn-danger"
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
