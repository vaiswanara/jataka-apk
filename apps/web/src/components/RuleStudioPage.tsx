import { useMemo, useState } from "react";
import { ArrowLeft, Code2, Download } from "lucide-react";
import { cityByKey } from "../engine/cities";
import { emptyBalaPerson, NAKSHATRAS } from "../lib/bala";
import { birthUtcOffsetHours } from "../lib/format";
import {
  calculateJataka,
  computeDivisionalChart,
  computeTransitChart,
  DIVISIONAL_CHARTS,
} from "../lib/jataka";
import {
  CUSTOM_CHART_OPTIONS,
  filterAnalyzerRulesForProfile,
  findDashaAtDate,
  JATAKA_CUSTOM_FIELD_GROUPS,
  mergeAnalyzerRulesForProfile,
  previewJatakaCustomRule,
  readAnalyzerActiveProfileId,
  readAnalyzerCustomRules,
  readAnalyzerOverrides,
  readAnalyzerProfiles,
  readAnalyzerTopics,
  saveAnalyzerOverrides,
  writeAnalyzerActiveProfileId,
  writeAnalyzerCustomRules,
  type AnalyzerTopic,
} from "../lib/jatakaAnalyzer";
import {
  readActiveMatchProfileId,
  readActiveMatchTopicId,
  readMatchProfiles,
  readMatchTopics,
  writeActiveMatchProfileId,
  writeActiveMatchTopicId,
  writeMatchProfiles,
  type MatchProfile,
  type MatchTopic,
} from "../lib/matchConditions";
import type { ResultCardPolarity } from "../lib/jatakaExtendedConditions";
import { readBirthProfiles, type BirthProfile } from "../lib/profiles";
import { formatPlanetName, formatRashiName, readAppSettings } from "../lib/settings";
import {
  CUSTOM_FIELD_GROUPS,
  readCustomRules,
  writeCustomRules,
  type FinderCustomRule,
} from "../lib/sunriseCustomRules";
import { readFinderEvents, type SunriseEvent } from "../lib/sunriseEventRules";
import {
  readActiveProfileId,
  readEventProfiles,
  writeActiveProfileId,
} from "../lib/sunriseFinderConditions";
import { previewFinderCustomRule } from "../lib/sunriseMuhurtha";
import FinderCustomRuleSettings from "./FinderCustomRuleSettings";
import SouthIndianKundali, { type ChartDropdownOption } from "./SouthIndianKundali";
import "../styles/sunriseMuhurtha.css";
import "../styles/jatakaAnalyzer.css";

export type StudioPageModule = "jataka-analyzer" | "muhurtha-finder" | "match-finder";

interface Props {
  initialPage?: StudioPageModule;
  onBack?: (page: StudioPageModule) => void;
}

const CHART_DROPDOWN_OPTIONS: ChartDropdownOption[] = [
  { key: 1, name: "Natal", code: "D1" },
  { key: 2, name: "Hora", code: "D2" },
  { key: 3, name: "Drekkana", code: "D3" },
  { key: 4, name: "Chaturthamsha", code: "D4" },
  { key: 7, name: "Saptamsha", code: "D7" },
  { key: 9, name: "Navamsha", code: "D9" },
  { key: 10, name: "Dashamsha", code: "D10" },
  { key: 12, name: "Dwadashamsha", code: "D12" },
  { key: 16, name: "Shodashamsha", code: "D16" },
  { key: 24, name: "Chaturvimshamsha", code: "D24" },
  { key: 30, name: "Trimshamsha", code: "D30" },
  { key: 60, name: "Shashtiamsha", code: "D60" },
  { key: "transit", name: "Transit", code: "T1" },
];

export default function RuleStudioPage({ initialPage = "jataka-analyzer", onBack }: Props) {
  const settings = useMemo(() => readAppSettings(), []);
  const birthProfiles = useMemo(() => readBirthProfiles(), []);
  const [studioPage, setStudioPage] = useState<StudioPageModule>(initialPage);

  // Jataka Analyzer state
  const [analyzerTopics] = useState<AnalyzerTopic[]>(readAnalyzerTopics);
  const [analyzerTopicId, setAnalyzerTopicId] = useState<string>(() => analyzerTopics[0]?.id ?? "general");
  const [analyzerProfileId, setAnalyzerProfileId] = useState<string>(() =>
    readAnalyzerActiveProfileId(analyzerTopics[0]?.id ?? "general"),
  );
  const [analyzerRules, setAnalyzerRules] = useState<FinderCustomRule[]>(readAnalyzerCustomRules);
  const [analyzerOverrides, setAnalyzerOverrides] = useState(() =>
    readAnalyzerOverrides(analyzerTopics[0]?.id ?? "general", readAnalyzerActiveProfileId(analyzerTopics[0]?.id ?? "general")),
  );

  // Muhurtha Finder state
  const [finderEvents] = useState(readFinderEvents);
  const [muhurthaEventId, setMuhurthaEventId] = useState<SunriseEvent>(() => finderEvents[0]?.id ?? "general");
  const [muhurthaProfileId, setMuhurthaProfileId] = useState<string>(() =>
    readActiveProfileId(finderEvents[0]?.id ?? "general"),
  );
  const [finderRules, setFinderRules] = useState<FinderCustomRule[]>(readCustomRules);

  // Match Finder state
  const [matchTopics] = useState<MatchTopic[]>(readMatchTopics);
  const [matchScopeId, setMatchScopeId] = useState<string>(() => readActiveMatchTopicId(readMatchTopics()));
  const [matchProfiles, setMatchProfiles] = useState<MatchProfile[]>(() =>
    readMatchProfiles(readActiveMatchTopicId(readMatchTopics())),
  );
  const [matchProfileId, setMatchProfileId] = useState<string>(() => {
    const tId = readActiveMatchTopicId(readMatchTopics());
    return readActiveMatchProfileId(readMatchProfiles(tId), tId);
  });
  const [matchTargetScope, setMatchTargetScope] = useState<"both" | "bride" | "groom">("both");

  // Horoscope & Date state
  const [selectedBirthId, setSelectedBirthId] = useState<string>(() => birthProfiles[0]?.id ?? "");
  const [targetDate, setTargetDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [chartSelection, setChartSelection] = useState<number | "transit">(1);

  const selectedBirth: BirthProfile | undefined = birthProfiles.find((p) => p.id === selectedBirthId);

  const chartState = useMemo(() => {
    const fallbackCity = cityByKey(settings.defaultCityKey || "hyderabad");
    const dateStr = selectedBirth?.date || "1982-02-16";
    const timeStr = selectedBirth?.time || "12:15";
    const bpCity = selectedBirth?.cityKey ? cityByKey(selectedBirth.cityKey) : fallbackCity;
    const usesManual = Boolean(selectedBirth?.manualCoords);
    const lat = usesManual ? selectedBirth?.latitude ?? bpCity.latitude : bpCity.latitude;
    const lon = usesManual ? selectedBirth?.longitude ?? bpCity.longitude : bpCity.longitude;
    const fixedOffset = usesManual ? selectedBirth?.timezoneOffset ?? 5.5 : undefined;
    const tzOffsetHours = birthUtcOffsetHours(dateStr, timeStr, bpCity.timeZone, fixedOffset);
    const [year, month, day] = dateStr.split("-").map(Number);
    const [hour, minute, second = 0] = timeStr.split(":").map(Number);

    const chart = calculateJataka({
      year,
      month,
      day,
      hour,
      minute,
      second,
      tzOffsetHours,
      ayanamsha: settings.ayanamsha,
      latitude: lat,
      longitude: lon,
    });
    return {
      chart,
      city: bpCity,
      dateStr,
      timeStr,
      placeLabel: usesManual ? selectedBirth?.placeName || bpCity.name : bpCity.name,
      lat,
      lon,
    };
  }, [selectedBirth, settings.ayanamsha, settings.defaultCityKey]);

  const targetDateObj = useMemo(() => {
    const [y, m, d] = targetDate.split("-").map(Number);
    if (y && m && d) return new Date(y, m - 1, d, 12, 0, 0);
    return new Date();
  }, [targetDate]);

  const transitChart = useMemo(
    () =>
      computeTransitChart({
        date: targetDateObj,
        latitude: chartState.lat,
        longitude: chartState.lon,
        ayanamsha: settings.ayanamsha,
      }),
    [targetDateObj, chartState.lat, chartState.lon, settings.ayanamsha],
  );

  const displayedChart = useMemo(() => {
    const { chart } = chartState;
    if (studioPage === "muhurtha-finder" || chartSelection === "transit") {
      return {
        title: studioPage === "muhurtha-finder" ? `Muhurtha Chart (${targetDate})` : "Gochara (Transit T1)",
        divisionLabel: "T1",
        centerTitle: studioPage === "muhurtha-finder" ? "Muhurtha" : "Transit",
        rasiMap: transitChart.t1RasiMap,
        ascendantRasiIndex: chart.ascendant.rasiIndex,
        showDegrees: true,
      };
    }
    const varga = chartSelection;
    const info = DIVISIONAL_CHARTS.find((c) => c.varga === varga) ?? DIVISIONAL_CHARTS[0];
    if (varga === 1) {
      return {
        title: "Rashi Chart",
        divisionLabel: "D1",
        centerTitle: "Rashi",
        rasiMap: chart.d1RasiMap,
        ascendantRasiIndex: chart.ascendant.rasiIndex,
        showDegrees: true,
      };
    }
    if (varga === 9) {
      return {
        title: `${info.name} Chart (D9)`,
        divisionLabel: "D9",
        centerTitle: info.name,
        rasiMap: chart.d9NavamshaMap,
        ascendantRasiIndex: chart.ascendant.navamshaRasiIndex,
        showDegrees: false,
      };
    }
    const div = computeDivisionalChart(varga, chart.ascendant, chart.planets);
    return {
      title: `${info.name} Chart (${info.label})`,
      divisionLabel: info.label,
      centerTitle: info.name,
      rasiMap: div.rasiMap,
      ascendantRasiIndex: div.ascendantRasiIndex,
      showDegrees: false,
    };
  }, [chartState, chartSelection, transitChart, studioPage, targetDate]);

  const activeDasha = useMemo(
    () => findDashaAtDate(chartState.chart, targetDateObj),
    [chartState.chart, targetDateObj],
  );

  // Derived active Topic/Event, Profiles, Rules, and Selected Rule IDs based on studioPage
  const currentTopicOptions = useMemo(() => {
    if (studioPage === "jataka-analyzer") return analyzerTopics;
    if (studioPage === "muhurtha-finder") return finderEvents.map((e) => ({ id: e.id, label: e.label }));
    return matchTopics;
  }, [studioPage, analyzerTopics, finderEvents, matchTopics]);

  const currentTopicId =
    studioPage === "jataka-analyzer"
      ? analyzerTopicId
      : studioPage === "muhurtha-finder"
        ? muhurthaEventId
        : matchScopeId;

  const currentProfileOptions = useMemo(() => {
    if (studioPage === "jataka-analyzer") return readAnalyzerProfiles(analyzerTopicId);
    if (studioPage === "muhurtha-finder") return readEventProfiles(muhurthaEventId);
    return matchProfiles.map((p) => ({ id: p.id, label: p.name }));
  }, [studioPage, analyzerTopicId, muhurthaEventId, matchProfiles]);

  const currentProfileId =
    studioPage === "jataka-analyzer"
      ? analyzerProfileId
      : studioPage === "muhurtha-finder"
        ? muhurthaProfileId
        : matchProfileId;

  const activeMatchProfile = matchProfiles.find((p) => p.id === matchProfileId);

  const profileAnalyzerRules = useMemo(
    () =>
      filterAnalyzerRulesForProfile(
        analyzerRules,
        analyzerTopicId,
        analyzerProfileId,
        analyzerOverrides.customRuleIds,
      ),
    [analyzerRules, analyzerTopicId, analyzerProfileId, analyzerOverrides.customRuleIds],
  );

  const activeRules: FinderCustomRule[] =
    studioPage === "jataka-analyzer"
      ? profileAnalyzerRules
      : studioPage === "match-finder"
        ? (activeMatchProfile?.customRules ?? finderRules)
        : finderRules;

  const selectedAnalyzerRuleIds = useMemo(() => {
    if (studioPage !== "jataka-analyzer") return undefined;
    if (Array.isArray(analyzerOverrides.customRuleIds)) {
      return analyzerOverrides.customRuleIds;
    }
    return profileAnalyzerRules.map((r) => r.id);
  }, [studioPage, analyzerOverrides.customRuleIds, profileAnalyzerRules]);

  const liveEvaluatedRules = useMemo(() => {
    if (studioPage === "jataka-analyzer") {
      const idSet = selectedAnalyzerRuleIds ? new Set(selectedAnalyzerRuleIds) : null;
      return profileAnalyzerRules.filter((r) => !idSet || idSet.has(r.id));
    }
    return activeRules.filter((r) => r.events.includes(currentTopicId as SunriseEvent));
  }, [studioPage, profileAnalyzerRules, selectedAnalyzerRuleIds, activeRules, currentTopicId]);

  const liveSummary = useMemo(() => {
    let passed = 0;
    const statuses: Record<string, "pass" | "fail"> = {};
    const balaPerson = selectedBirth
      ? {
        nakshatra: NAKSHATRAS[chartState.chart.birthPanchanga.nakshatra.index] ?? "",
        pada: chartState.chart.birthPanchanga.nakshatra.pada,
      }
      : emptyBalaPerson();

    for (const rule of liveEvaluatedRules) {
      const res =
        studioPage === "jataka-analyzer"
          ? previewJatakaCustomRule(rule, chartState.chart, transitChart, targetDateObj)
          : previewFinderCustomRule(rule, targetDate, "12:00", chartState.city, balaPerson);
      const ok = res.status === true;
      if (ok) passed += 1;
      statuses[rule.id] = ok ? "pass" : "fail";
    }
    return { passed, total: liveEvaluatedRules.length, statuses };
  }, [liveEvaluatedRules, studioPage, chartState, transitChart, targetDateObj, selectedBirth, targetDate]);

  function handleSelectTopic(nextId: string) {
    if (studioPage === "jataka-analyzer") {
      setAnalyzerTopicId(nextId);
      const nextProf = readAnalyzerActiveProfileId(nextId);
      setAnalyzerProfileId(nextProf);
      setAnalyzerOverrides(readAnalyzerOverrides(nextId, nextProf));
    } else if (studioPage === "muhurtha-finder") {
      const ev = nextId as SunriseEvent;
      setMuhurthaEventId(ev);
      setMuhurthaProfileId(readActiveProfileId(ev));
    } else {
      setMatchScopeId(nextId);
      writeActiveMatchTopicId(nextId);
      const nextProfiles = readMatchProfiles(nextId);
      setMatchProfiles(nextProfiles);
      setMatchProfileId(readActiveMatchProfileId(nextProfiles, nextId));
    }
  }

  function handleSelectProfile(nextId: string) {
    if (studioPage === "jataka-analyzer") {
      setAnalyzerProfileId(nextId);
      writeAnalyzerActiveProfileId(analyzerTopicId, nextId);
      setAnalyzerOverrides(readAnalyzerOverrides(analyzerTopicId, nextId));
    } else if (studioPage === "muhurtha-finder") {
      setMuhurthaProfileId(nextId);
      writeActiveProfileId(muhurthaEventId, nextId);
    } else {
      setMatchProfileId(nextId);
      writeActiveMatchProfileId(nextId, matchScopeId);
    }
  }

  function handleSaveRules(next: FinderCustomRule[]) {
    if (studioPage === "jataka-analyzer") {
      const prevIds = new Set(profileAnalyzerRules.map((r) => r.id));
      const addedIds = next.filter((r) => !prevIds.has(r.id)).map((r) => r.id);
      const merged = mergeAnalyzerRulesForProfile(
        analyzerRules,
        next,
        analyzerTopicId,
        analyzerProfileId,
        analyzerOverrides.customRuleIds,
      );
      setAnalyzerRules(merged);
      writeAnalyzerCustomRules(merged);
      if (addedIds.length > 0 && selectedAnalyzerRuleIds) {
        const nextIds = Array.from(new Set([...selectedAnalyzerRuleIds, ...addedIds]));
        const nextOv = { ...analyzerOverrides, customRuleIds: nextIds };
        setAnalyzerOverrides(nextOv);
        saveAnalyzerOverrides(analyzerTopicId, nextOv, analyzerProfileId);
      }
    } else if (studioPage === "muhurtha-finder") {
      setFinderRules(next);
      writeCustomRules(next);
    } else {
      const updatedProfiles = matchProfiles.map((p) =>
        p.id === matchProfileId ? { ...p, customRules: next } : p,
      );
      setMatchProfiles(updatedProfiles);
      writeMatchProfiles(updatedProfiles, matchScopeId);
      setFinderRules(next);
      writeCustomRules(next);
    }
  }

  function handleChangeSelectedAnalyzerRules(ids: string[]) {
    const nextOv = { ...analyzerOverrides, customRuleIds: ids };
    setAnalyzerOverrides(nextOv);
    saveAnalyzerOverrides(analyzerTopicId, nextOv, analyzerProfileId);
  }

  function handleGetRulePolarity(ruleId: string): ResultCardPolarity | "" {
    if (studioPage === "jataka-analyzer") {
      return analyzerOverrides?.resultCardMeta?.[`custom-${ruleId}`]?.polarity ?? "";
    }
    if (studioPage === "match-finder") {
      return matchProfiles.find((p) => p.id === matchProfileId)?.rulePolarity?.[ruleId] ?? "";
    }
    return "";
  }

  function handleChangeRulePolarity(ruleId: string, polarity: ResultCardPolarity | "") {
    if (studioPage === "jataka-analyzer") {
      const cardId = `custom-${ruleId}`;
      const nextMeta = { ...(analyzerOverrides?.resultCardMeta ?? {}) };
      const existing = nextMeta[cardId] ?? {};
      if (!polarity) {
        const { polarity: _removed, ...rest } = existing;
        if (!rest.customTitle && !rest.reference && !rest.explanation) {
          delete nextMeta[cardId];
        } else {
          nextMeta[cardId] = rest;
        }
      } else {
        nextMeta[cardId] = { ...existing, polarity };
      }
      const nextOv = { ...analyzerOverrides, resultCardMeta: nextMeta };
      setAnalyzerOverrides(nextOv);
      saveAnalyzerOverrides(analyzerTopicId, nextOv, analyzerProfileId);
      return;
    }
    if (studioPage === "match-finder") {
      const updatedProfiles = matchProfiles.map((p) => {
        if (p.id !== matchProfileId) return p;
        const nextPolarity = { ...(p.rulePolarity ?? {}) };
        if (polarity) nextPolarity[ruleId] = polarity;
        else delete nextPolarity[ruleId];
        return { ...p, rulePolarity: nextPolarity };
      });
      setMatchProfiles(updatedProfiles);
      writeMatchProfiles(updatedProfiles, matchScopeId);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("ejataka-match-profiles-changed"));
      }
    }
  }

  function exportTopicRules() {
    const topicLabel = currentTopicOptions.find((t) => t.id === currentTopicId)?.label ?? currentTopicId;
    const payload = {
      appName: "e-Jataka",
      version: "1.0",
      type: "jataka-analyzer-backup",
      exportedAt: new Date().toISOString(),
      topics: [{ id: currentTopicId, label: topicLabel }],
      profilesByTopic: { [currentTopicId]: [{ id: currentProfileId, label: currentProfileOptions.find((p) => p.id === currentProfileId)?.label ?? "Default" }] },
      activeProfileByTopic: { [currentTopicId]: currentProfileId },
      conditionsByTopicProfile: { [`${currentTopicId}:${currentProfileId}`]: { bhavaRules: {} } },
      customRules: liveEvaluatedRules,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ejataka-${studioPage}-${currentTopicId}-${currentProfileId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="ja-page rs-page">
      <div className="ja-container rs-container">
        <header className="ja-header rs-header rs-header-single">
          <div className="ja-title-block">
            <div className="ja-title-icon">
              <Code2 size={20} aria-hidden="true" />
            </div>
            <div>
              <h1>Custom Code</h1>
              <div className="rs-live-score rs-live-score-sm">
                <span className="ja-badge ja-badge-pass">{liveSummary.passed} Passed</span>
                <span className="ja-badge ja-badge-fail">{liveSummary.total - liveSummary.passed} Failed</span>
                <span className="ja-badge ja-badge-pct">{liveSummary.total} Rules</span>
              </div>
            </div>
          </div>

          <div className="rs-header-controls">
            <div className="rs-control-field rs-control-stacked">
              <label htmlFor="rs-page-select">Page</label>
              <select
                id="rs-page-select"
                value={studioPage}
                onChange={(e) => setStudioPage(e.target.value as StudioPageModule)}
              >
                <option value="jataka-analyzer">Jataka Analyzer</option>
                <option value="muhurtha-finder">Muhurtha Finder</option>
                <option value="match-finder">Match Finder</option>
              </select>
            </div>

            <div className="rs-control-field rs-control-stacked">
              <label htmlFor="rs-topic-select">Topic</label>
              <select
                id="rs-topic-select"
                value={currentTopicId}
                onChange={(e) => handleSelectTopic(e.target.value)}
              >
                {currentTopicOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="rs-control-field rs-control-stacked">
              <label htmlFor="rs-profile-select">Profile</label>
              <select
                id="rs-profile-select"
                value={currentProfileId}
                onChange={(e) => handleSelectProfile(e.target.value)}
              >
                {currentProfileOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {studioPage === "match-finder" && (
              <div className="rs-control-field rs-control-stacked">
                <label htmlFor="rs-match-target-select">Target</label>
                <select
                  id="rs-match-target-select"
                  value={matchTargetScope}
                  onChange={(e) => setMatchTargetScope(e.target.value as "both" | "bride" | "groom")}
                >
                  <option value="both">Both (Bride &amp; Groom)</option>
                  <option value="bride">👧 Bride Only</option>
                  <option value="groom">👦 Groom Only</option>
                </select>
              </div>
            )}

            <button
              type="button"
              className="ja-mode-btn rs-top-btn"
              onClick={exportTopicRules}
              title="Export current rules as JSON"
            >
              <Download size={14} aria-hidden="true" />
              Export
            </button>

            <div className="rs-control-field rs-control-stacked">
              <label htmlFor="rs-horoscope">DOB</label>
              <select
                id="rs-horoscope"
                value={selectedBirthId}
                onChange={(e) => setSelectedBirthId(e.target.value)}
              >
                {birthProfiles.length === 0 && <option value="">Sample Chart (1982-02-16)</option>}
                {birthProfiles.map((bp) => (
                  <option key={bp.id} value={bp.id}>
                    {bp.name} ({bp.date})
                  </option>
                ))}
              </select>
            </div>

            <div className="rs-control-field rs-control-stacked">
              <label htmlFor="rs-target-date">{studioPage === "muhurtha-finder" ? "Muhurtha Date" : "Transit Date"}</label>
              <input
                id="rs-target-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>

            {onBack && (
              <button
                type="button"
                className="ja-mode-btn active rs-top-btn"
                onClick={() => onBack(studioPage)}
              >
                <ArrowLeft size={14} aria-hidden="true" />
                Back
              </button>
            )}
          </div>
        </header>

        <div className="rs-layout">
          <div className="rs-main-col">
            <section className="ja-card rs-studio-card">
              <FinderCustomRuleSettings
                key={`${studioPage}-${currentTopicId}-${currentProfileId}-${studioPage === "match-finder" ? matchTargetScope : ""}`}
                rules={activeRules}
                event={
                  (studioPage === "match-finder"
                    ? matchTargetScope === "bride"
                      ? "custom-match-bride"
                      : matchTargetScope === "groom"
                        ? "custom-match-groom"
                        : "marriage"
                    : currentTopicId) as SunriseEvent
                }
                titlePrefix={
                  studioPage === "match-finder"
                    ? matchTargetScope === "bride"
                      ? "Bride "
                      : matchTargetScope === "groom"
                        ? "Groom "
                        : "Both "
                    : ""
                }
                date={targetDate}
                placeLabel={chartState.placeLabel}
                onSave={handleSaveRules}
                fieldGroups={studioPage === "jataka-analyzer" ? JATAKA_CUSTOM_FIELD_GROUPS : CUSTOM_FIELD_GROUPS}
                chartOptions={studioPage === "jataka-analyzer" ? CUSTOM_CHART_OPTIONS : undefined}
                previewNote={
                  studioPage === "jataka-analyzer"
                    ? "Evaluates against the selected DOB and Transit Date."
                    : "Evaluates against the selected Muhurtha / Target Date and Birth Profile."
                }
                defaultOpen
                savedListBelow
                ruleStatuses={liveSummary.statuses}
                selectedRuleIds={studioPage === "jataka-analyzer" ? selectedAnalyzerRuleIds : undefined}
                onChangeSelectedRuleIds={studioPage === "jataka-analyzer" ? handleChangeSelectedAnalyzerRules : undefined}
                getRulePolarity={studioPage === "muhurtha-finder" ? undefined : handleGetRulePolarity}
                onChangeRulePolarity={studioPage === "muhurtha-finder" ? undefined : handleChangeRulePolarity}
                onPreview={async (rule, d, t) => {
                  if (studioPage === "jataka-analyzer") {
                    return previewJatakaCustomRule(rule, chartState.chart, transitChart, targetDateObj);
                  }
                  const balaPerson = selectedBirth
                    ? {
                      nakshatra: NAKSHATRAS[chartState.chart.birthPanchanga.nakshatra.index] ?? "",
                      pada: chartState.chart.birthPanchanga.nakshatra.pada,
                    }
                    : emptyBalaPerson();
                  return previewFinderCustomRule(rule, d, t, chartState.city, balaPerson);
                }}
              />
            </section>
          </div>

          <aside className="rs-chart-col">
            <section className="ja-card ja-chart-card rs-sticky-chart">
              <div className="ja-chart-wrap">
                <SouthIndianKundali
                  title={displayedChart.title}
                  divisionLabel={displayedChart.divisionLabel}
                  centerTitle={displayedChart.centerTitle}
                  rasiMap={displayedChart.rasiMap}
                  ascendantRasiIndex={displayedChart.ascendantRasiIndex}
                  showDegrees={displayedChart.showDegrees}
                  dropdownOptions={studioPage === "jataka-analyzer" ? CHART_DROPDOWN_OPTIONS : undefined}
                  selectedDropdownKey={chartSelection}
                  onSelectDropdownOption={(key) => setChartSelection(key === "transit" ? "transit" : Number(key))}
                  gearTitle="Select Divisional or Transit Chart"
                />
              </div>

              <div className="ja-summary-strip" style={{ marginTop: "0.75rem" }}>
                <span className="ja-summary-pill">
                  <strong>Lagna:</strong> {formatRashiName(chartState.chart.ascendant.rasiIndex, settings.rashiNaming)}
                </span>
                <span className="ja-summary-pill">
                  <strong>Moon:</strong> {formatRashiName(chartState.chart.moonPosition.rasiIndex, settings.rashiNaming)}
                </span>
                {activeDasha && (
                  <span className="ja-summary-pill">
                    <strong>MD–AD:</strong> {formatPlanetName(activeDasha.mahadasha, settings.planetNaming)} – {formatPlanetName(activeDasha.antardasha, settings.planetNaming)}
                  </span>
                )}
              </div>

              <div className="rs-cheatsheet">
                <h3>Quick Shorthand Guide</h3>
                <ul>
                  <li><strong>Planets:</strong> <code>Su, Ch, Ku, Bu, Gu, Sk, Sa, Ra, Ke</code></li>
                  <li><strong>Houses / Rashis / Lords:</strong> <code>H1..H12</code>, <code>R1..R12</code>, <code>L1..L12</code></li>
                  <li><strong>Placement:</strong> <code>L2 in H6</code>, <code>Ku notin H8</code>, <code>Sk in R12</code></li>
                  <li><strong>Transit from Natal Moon:</strong> <code>T1: Gu from Ch in H5</code></li>
                  <li><strong>Aspects &amp; Conjunction:</strong> <code>Gu aspects H7</code>, <code>L6 noconjunct L10</code></li>
                  <li><strong>Strength &amp; Dasha:</strong> <code>L2 is Weak AND L11 is Strong</code>, <code>MD-AD of L2 and L6</code></li>
                </ul>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
