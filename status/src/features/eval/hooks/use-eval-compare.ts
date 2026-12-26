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
import { gateRates, judgeRates, kpisOf, trendPoints } from "@/features/eval/utils/compare";
import { comparisonOf } from "@/features/eval/utils/comparison";
import { conditionTextOf, sameConditionOf } from "@/features/eval/utils/history";

export interface EvalCompareProps {
  readonly skill: string;
  readonly candidate: EvalSummary;
  readonly candidateSource: EvalSource;
  readonly baseline: EvalSummary | null;
  readonly baselineSource: EvalSource | null;
  readonly history: readonly EvalPoint[];
}

export interface EvalCompareView {
  readonly comparison: Comparison;
  readonly tab: CompareTab;
  readonly tabItems: readonly SubMenuItem[];
  readonly casesTabTo: string;
  readonly kpis: readonly Kpi[];
  readonly gateRates: readonly RateRow[];
  readonly judgeRates: readonly RateRow[];
  readonly trendPoints: readonly EvalPoint[];
  readonly historyCondition: string | null;
  readonly openedCase: CaseDiff | null;
  readonly openCase: (name: string) => void;
  readonly closeCase: () => void;
}

const TABS: readonly (readonly [CompareTab, string])[] = [[CompareTab.SUMMARY, "요약"], [CompareTab.CASES, "사례"], [CompareTab.TREND, "추이"]];

function tabOf(param: string | null): CompareTab {
  return TABS.find(([tab]: readonly [CompareTab, string]): boolean => tab === param)?.[0] ?? CompareTab.SUMMARY;
}

export function useEvalCompare({ skill, candidate, candidateSource, baseline, baselineSource, history }: EvalCompareProps): EvalCompareView {
  const [openedName, setOpenedName] = useState<string | null>(null);
  const [searchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const tab: CompareTab = tabOf(searchParams.get("view"));

  function tabToOf(name: CompareTab): string {
    const next: URLSearchParams = new URLSearchParams(searchParams);
    next.set("view", name);
    return `?${next.toString()}`;
  }

  function closeCase(): void {
    setOpenedName(null);
  }

  const comparison: Comparison = comparisonOf(skill, candidate, candidateSource, baseline, baselineSource);
  const tabItems: SubMenuItem[] = TABS.map(([name, label]: readonly [CompareTab, string]): SubMenuItem => ({
    to: tabToOf(name),
    label: label,
    isActive: (): boolean => tab === name,
  }));
  const sameCondition: string | null = sameConditionOf(history);
  return {
    comparison: comparison,
    tab: tab,
    tabItems: tabItems,
    casesTabTo: tabToOf(CompareTab.CASES),
    kpis: kpisOf(candidate, comparison.comparable, history),
    gateRates: gateRates(candidate, comparison.comparable, comparison.columns),
    judgeRates: judgeRates(candidate, comparison.comparable),
    trendPoints: trendPoints(history, candidate),
    historyCondition: sameCondition === null || sameCondition === conditionTextOf(candidate) ? null : sameCondition,
    openedCase: comparison.diffs.find((diff: CaseDiff): boolean => diff.evalCase.name === openedName) ?? null,
    openCase: setOpenedName,
    closeCase: closeCase,
  };
}
