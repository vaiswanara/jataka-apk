import { useState, useMemo } from "react";
import {
  Users,
  User,
  ArrowUpDown,
  Filter,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Eye,
  FileText,
  Plus,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type {
  ConditionTargetScope,
  MatchMarriageRules,
  PersonCalculatedData,
} from "../lib/matchConditions";
import { evaluateAllMatchConditions } from "../lib/matchConditions";
import type { BhavaSelections } from "../lib/sunriseBhavaRules";
import type {
  CalculatedMatchPerson,
  PersonMatchData,
} from "./MatchFinderPage";

export interface BatchCandidateMatchResult {
  candidate: PersonMatchData;
  candidateCalc: CalculatedMatchPerson;
  evaluation: ReturnType<typeof evaluateAllMatchConditions>;
  ashtakutaScore: number;
  ashtakutaMax: number;
  ashtakutaPercent: number;
  passedCount: number;
  totalConditions: number;
  isKujaBalanced: boolean;
  verdict: "ideal" | "favorable" | "incompatible";
}

interface MatchFinderBatchViewProps {
  anchorRole: "bride" | "groom";
  onSwitchAnchorRole: (role: "bride" | "groom") => void;
  anchorPerson: PersonMatchData;
  anchorCalc: CalculatedMatchPerson;
  candidates: PersonMatchData[];
  onInspectCandidate: (candidate: PersonMatchData) => void;
  onDetailedCandidate: (candidate: PersonMatchData) => void;
  onAddCandidateClick: () => void;
  marriageRules: MatchMarriageRules;
  brideBhavaRules: BhavaSelections;
  groomBhavaRules: BhavaSelections;
  bothBhavaRules: BhavaSelections;
  targetScope: ConditionTargetScope;
  calculatePersonMatch: (person: PersonMatchData) => CalculatedMatchPerson;
}

export default function MatchFinderBatchView({
  anchorRole,
  onSwitchAnchorRole,
  anchorPerson,
  anchorCalc,
  candidates,
  onInspectCandidate,
  onDetailedCandidate,
  onAddCandidateClick,
  marriageRules,
  brideBhavaRules,
  groomBhavaRules,
  bothBhavaRules,
  targetScope,
  calculatePersonMatch,
}: MatchFinderBatchViewProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    candidates.map((c) => c.id),
  );
  const [filterType, setFilterType] = useState<"all" | "passed" | "ideal">("all");
  const [sortBy, setSortBy] = useState<"score" | "gunas" | "name" | "age">("score");
  const [expandedIds, setExpandedIds] = useState<string[]>([]);

  const toggleExpanded = (candidateId: string) => {
    setExpandedIds((prev) =>
      prev.includes(candidateId)
        ? prev.filter((id) => id !== candidateId)
        : [...prev, candidateId],
    );
  };

  // Evaluate all selected candidates
  const results = useMemo<BatchCandidateMatchResult[]>(() => {
    if (!anchorCalc.planets || "error" in anchorCalc) return [];

    const candidateRole = anchorRole === "bride" ? "Groom" : "Bride";

    return candidates
      .filter((c) => selectedIds.includes(c.id))
      .map((cand) => {
        const cCalc = calculatePersonMatch(cand);
        if (!cCalc.planets || "error" in cCalc) {
          return null;
        }

        const anchorCalculatedData: PersonCalculatedData = {
          name: anchorPerson.name,
          gender: anchorPerson.gender,
          nakshatraIndex: anchorCalc.nakshatraIndex!,
          rashiIndex: anchorCalc.rashiIndex!,
          pada: anchorCalc.pada!,
          ascendantRasiIndex: anchorCalc.ascendantRasiIndex!,
          moonNavamshaRasiIndex: anchorCalc.moonNavamshaRasiIndex!,
          planets: anchorCalc.planets!,
        };

        const candCalculatedData: PersonCalculatedData = {
          name: cand.name,
          gender: cand.gender,
          nakshatraIndex: cCalc.nakshatraIndex!,
          rashiIndex: cCalc.rashiIndex!,
          pada: cCalc.pada!,
          ascendantRasiIndex: cCalc.ascendantRasiIndex!,
          moonNavamshaRasiIndex: cCalc.moonNavamshaRasiIndex!,
          planets: cCalc.planets!,
        };

        const brideData =
          anchorRole === "bride" ? anchorCalculatedData : candCalculatedData;
        const groomData =
          anchorRole === "bride" ? candCalculatedData : anchorCalculatedData;

        const evalResult = evaluateAllMatchConditions(
          brideData,
          groomData,
          marriageRules,
          brideBhavaRules,
          groomBhavaRules,
          bothBhavaRules,
          targetScope,
        );

        // Kuja Balance
        const kujaItem = evalResult.items.find((i) => i.id === "kuja-balance");
        const isKujaBalanced = kujaItem ? kujaItem.status === "pass" : true;

        // Verdict
        let verdict: "ideal" | "favorable" | "incompatible" = "incompatible";
        if (evalResult.failed === 0 && evalResult.ashtakutaScore >= marriageRules.minAshtakutaScore) {
          verdict = "ideal";
        } else if (evalResult.failed <= 2 && evalResult.ashtakutaScore >= marriageRules.minAshtakutaScore) {
          verdict = "favorable";
        }

        const ashtakutaPercent =
          evalResult.ashtakutaMax > 0
            ? Math.round((evalResult.ashtakutaScore / evalResult.ashtakutaMax) * 100)
            : 0;

        return {
          candidate: cand,
          candidateCalc: cCalc,
          evaluation: evalResult,
          ashtakutaScore: evalResult.ashtakutaScore,
          ashtakutaMax: evalResult.ashtakutaMax,
          ashtakutaPercent,
          passedCount: evalResult.passed,
          totalConditions: evalResult.total,
          isKujaBalanced,
          verdict,
        };
      })
      .filter((r): r is BatchCandidateMatchResult => r !== null);
  }, [
    anchorPerson,
    anchorCalc,
    anchorRole,
    candidates,
    selectedIds,
    marriageRules,
    brideBhavaRules,
    groomBhavaRules,
    bothBhavaRules,
    targetScope,
    calculatePersonMatch,
  ]);

  // Filtered & Sorted results
  const filteredAndSorted = useMemo(() => {
    let list = [...results];

    if (filterType === "passed") {
      list = list.filter(
        (r) =>
          r.ashtakutaScore >= marriageRules.minAshtakutaScore &&
          r.evaluation.failed <= 2,
      );
    } else if (filterType === "ideal") {
      list = list.filter((r) => r.verdict === "ideal");
    }

    list.sort((a, b) => {
      if (sortBy === "score") {
        if (b.passedCount !== a.passedCount) return b.passedCount - a.passedCount;
        return b.ashtakutaScore - a.ashtakutaScore;
      }
      if (sortBy === "gunas") {
        return b.ashtakutaScore - a.ashtakutaScore;
      }
      if (sortBy === "name") {
        return a.candidate.name.localeCompare(b.candidate.name);
      }
      if (sortBy === "age") {
        return b.candidate.date.localeCompare(a.candidate.date);
      }
      return 0;
    });

    return list;
  }, [results, filterType, sortBy, marriageRules.minAshtakutaScore]);

  const candidateRoleLabel = anchorRole === "bride" ? "Groom" : "Bride";
  const anchorRoleLabel = anchorRole === "bride" ? "Bride" : "Groom";

  function handleSelectAll(select: boolean) {
    if (select) {
      setSelectedIds(candidates.map((c) => c.id));
    } else {
      setSelectedIds([]);
    }
  }

  function handleToggleCandidate(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  }

  return (
    <div className="mf-batch-view-container">
      {/* Top Banner: Anchor (Primary Person) Card */}
      <section className="mf-batch-anchor-card">
        <div className="mf-batch-anchor-main">
          <div className="mf-batch-anchor-badge-row">
            <span className="mf-batch-tag">Primary Anchor</span>
            <div className="mf-batch-role-toggle">
              <button
                type="button"
                className={`mf-role-pill ${anchorRole === "bride" ? "active" : ""}`}
                onClick={() => onSwitchAnchorRole("bride")}
              >
                👰 Bride as Primary
              </button>
              <button
                type="button"
                className={`mf-role-pill ${anchorRole === "groom" ? "active" : ""}`}
                onClick={() => onSwitchAnchorRole("groom")}
              >
                🤵 Groom as Primary
              </button>
            </div>
          </div>

          <div className="mf-batch-anchor-details">
            <h2 className="mf-batch-anchor-name">
              {anchorPerson.name} ({anchorRoleLabel})
            </h2>
            <div className="mf-batch-anchor-astro-chips">
              <span className="mf-astro-chip">
                Nakshatra: <strong>{anchorCalc.nakshatraPada || "—"}</strong>
              </span>
              <span className="mf-astro-chip">
                Rashi: <strong>{anchorCalc.rashiName || "—"}</strong>
              </span>
              <span className="mf-astro-chip">
                Lagna: <strong>{anchorCalc.ascendantRasiIndex !== undefined ? ["Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya", "Tula", "Vrischika", "Dhanu", "Makara", "Kumbha", "Meena"][anchorCalc.ascendantRasiIndex] : "—"}</strong>
              </span>
              <span className="mf-astro-chip">
                Place: <strong>{anchorPerson.placeName}</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="mf-batch-anchor-stats">
          <div className="mf-stat-item">
            <span className="mf-stat-label">Candidate Pool (💍 Matchmaking)</span>
            <strong className="mf-stat-value">
              {candidates.length} {candidateRoleLabel}s
            </strong>
          </div>
          <div className="mf-stat-item">
            <span className="mf-stat-label">Active Comparison</span>
            <strong className="mf-stat-value">
              {selectedIds.length} Selected
            </strong>
          </div>
        </div>
      </section>

      {/* Control Bar: Filters, Sorting, Selection, Add Candidate */}
      <section className="mf-batch-control-bar">
        <div className="mf-batch-filter-group">
          <div className="mf-filter-chips">
            <button
              type="button"
              className={`mf-batch-chip ${filterType === "all" ? "active" : ""}`}
              onClick={() => setFilterType("all")}
            >
              All Candidates ({results.length})
            </button>
            <button
              type="button"
              className={`mf-batch-chip ${filterType === "passed" ? "active" : ""}`}
              onClick={() => setFilterType("passed")}
            >
              Moderate &amp; Above (≥ {marriageRules.minAshtakutaScore} Gunas)
            </button>
            <button
              type="button"
              className={`mf-batch-chip ${filterType === "ideal" ? "active" : ""}`}
              onClick={() => setFilterType("ideal")}
            >
              Excellent (100% Passed)
            </button>
          </div>

          <div className="mf-batch-select-actions">
            <button
              type="button"
              className="mf-batch-text-btn"
              onClick={() => handleSelectAll(true)}
            >
              Select All
            </button>
            <span className="mf-sep">·</span>
            <button
              type="button"
              className="mf-batch-text-btn"
              onClick={() => handleSelectAll(false)}
            >
              Clear
            </button>
          </div>
        </div>

        <div className="mf-batch-right-controls">
          <label className="mf-batch-sort-label">
            <ArrowUpDown size={14} aria-hidden="true" />
            <span>Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="mf-batch-select"
            >
              <option value="score">Best Overall Match</option>
              <option value="gunas">Ashtakuta Gunas</option>
              <option value="name">Candidate Name</option>
              <option value="age">Age</option>
            </select>
          </label>

          <button
            type="button"
            className="mf-batch-toggle-all-btn"
            onClick={() => {
              if (expandedIds.length === filteredAndSorted.length && filteredAndSorted.length > 0) {
                setExpandedIds([]);
              } else {
                setExpandedIds(filteredAndSorted.map((r) => r.candidate.id));
              }
            }}
            title="Expand or collapse all candidate breakdowns"
          >
            {expandedIds.length > 0 && expandedIds.length === filteredAndSorted.length ? (
              <>
                <ChevronUp size={15} /> Collapse All
              </>
            ) : (
              <>
                <ChevronDown size={15} /> Expand All
              </>
            )}
          </button>

          <button
            type="button"
            className="mf-batch-add-btn"
            onClick={onAddCandidateClick}
            title={`Add new ${candidateRoleLabel} profile`}
          >
            <Plus size={16} aria-hidden="true" /> Add {candidateRoleLabel}
          </button>
        </div>
      </section>

      {/* Leaderboard Table */}
      {filteredAndSorted.length === 0 ? (
        <div className="mf-batch-empty-state">
          <Users size={48} className="mf-empty-icon" />
          <h3>No Matchmaking Candidates Found</h3>
          <p>
            {candidates.length === 0
              ? `No ${candidateRoleLabel.toLowerCase()} profiles found with category "💍 Matchmaking". Only profiles saved under the Matchmaking category appear here. You can set the category in the Profiles page or click below.`
              : "Try switching filters to 'All Candidates' or adjust your selection above."}
          </p>
          <button
            type="button"
            className="mf-batch-add-btn"
            onClick={onAddCandidateClick}
          >
            <Plus size={16} /> Add First {candidateRoleLabel}
          </button>
        </div>
      ) : (
        <div className="mf-batch-table-wrap">
          <table className="mf-batch-table" aria-label="Batch Candidate Match Table">
            <thead>
              <tr>
                <th style={{ width: "40px" }}>#</th>
                <th style={{ width: "40px" }}>Use</th>
                <th>Candidate ({candidateRoleLabel})</th>
                <th>Ashtakuta Gunas</th>
                <th>Conditions Passed</th>
                <th>Kuja Dosha</th>
                <th>Compatibility</th>
                <th style={{ width: "220px", textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredAndSorted.map((r, index) => {
                const isExpanded = expandedIds.includes(r.candidate.id);
                const isSelected = selectedIds.includes(r.candidate.id);

                return (
                  <>
                    <tr
                      key={r.candidate.id}
                      className={`mf-batch-row ${isExpanded ? "expanded" : ""} ${r.verdict}`}
                    >
                      <td className="mf-cell-rank">
                        <span className={`mf-rank-badge rank-${index + 1}`}>
                          {index + 1}
                        </span>
                      </td>
                      <td className="mf-cell-checkbox">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleCandidate(r.candidate.id)}
                          aria-label={`Select candidate ${r.candidate.name}`}
                        />
                      </td>
                      <td className="mf-cell-candidate">
                        <div className="mf-cand-name-row">
                          <strong>{r.candidate.name}</strong>
                          <span className="mf-cand-birth">
                            {r.candidate.date} ({r.candidate.placeName})
                          </span>
                        </div>
                        <div className="mf-cand-astro-row">
                          <span>
                            {r.candidateCalc.nakshatraPada || "—"} ·{" "}
                            {r.candidateCalc.rashiName || "—"}
                          </span>
                        </div>
                      </td>
                      <td className="mf-cell-gunas">
                        <div className="mf-guna-score-wrap">
                          <strong
                            className={
                              r.ashtakutaScore >= marriageRules.minAshtakutaScore
                                ? "pass-color"
                                : "fail-color"
                            }
                          >
                            {r.ashtakutaScore}
                          </strong>
                          <span className="mf-guna-max">/ {r.ashtakutaMax}</span>
                        </div>
                        <div className="mf-guna-bar">
                          <div
                            className={`mf-guna-bar-fill ${r.ashtakutaScore >= marriageRules.minAshtakutaScore ? "pass-fill" : "fail-fill"}`}
                            style={{
                              width: `${Math.min(100, Math.max(5, (r.ashtakutaScore / 36) * 100))}%`,
                            }}
                          />
                        </div>
                      </td>
                      <td className="mf-cell-conditions">
                        <div className="mf-condition-score-wrap">
                          <span className="mf-cond-num">
                            <strong>{r.passedCount}</strong> / {r.totalConditions}
                          </span>
                          <span className="mf-cond-pct">
                            ({Math.round((r.passedCount / r.totalConditions) * 100)}%)
                          </span>
                        </div>
                      </td>
                      <td className="mf-cell-kuja">
                        {r.isKujaBalanced ? (
                          <span className="mf-kuja-badge-pass" title="Kuja Dosha balanced or free">
                            <CheckCircle2 size={14} /> Balanced
                          </span>
                        ) : (
                          <span className="mf-kuja-badge-fail" title="Kuja Dosha parity mismatch">
                            <AlertTriangle size={14} /> Mismatch
                          </span>
                        )}
                      </td>
                      <td className="mf-cell-verdict">
                        <span className={`mf-verdict-pill ${r.verdict}`}>
                          {r.verdict === "ideal" && "🟢 Excellent"}
                          {r.verdict === "favorable" && "🟡 Moderate"}
                          {r.verdict === "incompatible" && "🔴 Caution"}
                        </span>
                      </td>
                      <td className="mf-cell-actions">
                        <div className="mf-row-actions">
                          <button
                            type="button"
                            className="mf-batch-inspect-btn"
                            onClick={() => onInspectCandidate(r.candidate)}
                            title="Inspect complete 1-to-1 Kundali & Conditions breakdown"
                          >
                            <Eye size={14} /> Inspect
                          </button>
                          <button
                            type="button"
                            className="mf-batch-detailed-btn"
                            onClick={() => onDetailedCandidate(r.candidate)}
                            title="Open detailed Ashtakuta matching page with full Guna Milan table"
                          >
                            <FileText size={14} /> Detailed
                          </button>
                          <button
                            type="button"
                            className="mf-batch-expand-btn"
                            onClick={() => toggleExpanded(r.candidate.id)}
                            title={isExpanded ? "Collapse summary" : "Expand quick summary"}
                            aria-expanded={isExpanded}
                          >
                            {isExpanded ? (
                              <ChevronUp size={16} />
                            ) : (
                              <ChevronDown size={16} />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* Inline Quick Summary Drawer */}
                    {isExpanded && (
                      <tr className="mf-expanded-row">
                        <td colSpan={8}>
                          <div className="mf-expanded-content">
                            <div className="mf-expanded-section">
                              <h4>✨ Ashtakuta Breakdown (Kuta by Kuta)</h4>
                              <div className="mf-kuta-rows-list">
                                {r.evaluation.items
                                  .filter((i) => i.category === "ashtakuta")
                                  .map((item) => (
                                    <div
                                      key={item.id}
                                      className={`mf-kuta-row ${item.status}`}
                                    >
                                      <div className="mf-kuta-row-header">
                                        <span className="mf-kuta-status-icon" aria-hidden="true">
                                          {item.status === "pass" ? "✓" : item.status === "warning" ? "⚠️" : item.status === "fail" ? "✕" : "—"}
                                        </span>
                                        <span className="mf-kuta-name">{item.title}</span>
                                        <span className={`mf-kuta-badge ${item.status}`}>
                                          {item.status === "pass" ? "Pass" : item.status === "warning" ? "Caution" : item.status === "fail" ? "Alert" : "Ignored"}
                                        </span>
                                      </div>
                                      {item.detail && (
                                        <div className="mf-kuta-detail">{item.detail}</div>
                                      )}
                                    </div>
                                  ))}
                              </div>
                            </div>

                            <div className="mf-expanded-section">
                              <h4>🛡️ Kuja &amp; Chart Conditions</h4>
                              <div className="mf-cond-rows-list">
                                {r.evaluation.items
                                  .filter((i) => i.category !== "ashtakuta")
                                  .map((item) => (
                                    <div
                                      key={item.id}
                                      className={`mf-cond-row ${item.status}`}
                                    >
                                      <div className="mf-cond-row-left">
                                        <span className="mf-cond-status-icon" aria-hidden="true">
                                          {item.status === "pass" ? "✓" : item.status === "warning" ? "⚠️" : item.status === "fail" ? "✕" : "—"}
                                        </span>
                                        <div className="mf-cond-text-wrap">
                                          <span className="mf-cond-title">{item.title}</span>
                                          <span className="mf-cond-detail">{item.detail}</span>
                                        </div>
                                      </div>
                                      <span className={`mf-cond-badge ${item.status}`}>
                                        {item.status === "pass" ? "Satisfied" : item.status === "warning" ? "Caution" : item.status === "fail" ? "Afflicted" : "Ignored"}
                                      </span>
                                    </div>
                                  ))}
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
