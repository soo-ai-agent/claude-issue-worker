import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import type { SubMenuItem } from "@/components/layouts/sub-menu";
import { CompareTab } from "@/features/eval/types/compare-tab";
import type { Comparison } from "@/features/eval/types/comparison";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSource } from "@/features/eval/types/eval-source";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { Kpi } from "@/features/eval/types/kpi";
import type { RateRow } from "@/features/eval/types/rate-row";
import {
  makeGateRateRows,
  makeJudgeRateRows,
  makeKpis,
  makeTrendPoints,
} from "@/features/eval/utils/compare";
import { makeComparison } from "@/features/eval/utils/comparison";
import { makeConditionText, findSharedCondition } from "@/features/eval/utils/history";

export interface EvalCompareProps {
  skill: string;
  candidate: EvalSummary;
  candidateSource: EvalSource;
  baseline: EvalSummary | null;
  baselineSource: EvalSource | null;
  history: EvalPoint[];
}

export interface EvalCompareView {
  comparison: Comparison;
  tab: CompareTab;
  tabItems: SubMenuItem[];
  casesTabTo: string;
  kpis: Kpi[];
  gateRates: RateRow[];
  judgeRates: RateRow[];
  trendPoints: EvalPoint[];
  historyCondition: string | null;
  openedCase: CaseDiff | null;
  openCase: (name: string) => void;
  closeCase: () => void;
}

const TABS: [CompareTab, string][] = [
  [CompareTab.SUMMARY, "요약"],
  [CompareTab.CASES, "사례"],
  [CompareTab.TREND, "추이"],
];

function readCompareTab(param: string | null): CompareTab {
  return TABS.find(([tab]) => tab === param)?.[0] ?? CompareTab.SUMMARY;
}

export function useEvalCompare({
  skill,
  candidate,
  candidateSource,
  baseline,
  baselineSource,
  history,
}: EvalCompareProps): EvalCompareView {
  const [openedName, setOpenedName] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const tab = readCompareTab(searchParams.get("view"));

  function getTabLink(name: CompareTab): string {
    const next = new URLSearchParams(searchParams);
    next.set("view", name);
    return `?${next.toString()}`;
  }

  function closeCase() {
    setOpenedName(null);
  }

  const comparison = makeComparison(skill, candidate, candidateSource, baseline, baselineSource);
  const tabItems = TABS.map(([name, label]): SubMenuItem => ({
    to: getTabLink(name),
    label,
    isActive: () => tab === name,
  }));
  const sameCondition = findSharedCondition(history);
  return {
    comparison,
    tab,
    tabItems,
    casesTabTo: getTabLink(CompareTab.CASES),
    kpis: makeKpis(candidate, comparison.comparableBaseline, history),
    gateRates: makeGateRateRows(candidate, comparison.comparableBaseline, comparison.columns),
    judgeRates: makeJudgeRateRows(candidate, comparison.comparableBaseline),
    trendPoints: makeTrendPoints(history, candidate),
    historyCondition:
      sameCondition === null || sameCondition === makeConditionText(candidate)
        ? null
        : sameCondition,
    openedCase: comparison.diffs.find((diff) => diff.evalCase.name === openedName) ?? null,
    openCase: setOpenedName,
    closeCase,
  };
}
