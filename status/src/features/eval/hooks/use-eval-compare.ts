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
  // 고른 하위 탭과 탭 메뉴. 고른 탭은 후보·기준처럼 주소(?view=)에 둔다
  readonly tab: CompareTab;
  readonly tabItems: readonly SubMenuItem[];
  // 사례 탭으로 가는 주소
  readonly casesTabTo: string;
  readonly kpis: readonly Kpi[];
  readonly gateRates: readonly RateRow[];
  readonly judgeRates: readonly RateRow[];
  readonly trendPoints: readonly EvalPoint[];
  // 회차 표 위에 적을 조건. 회차마다 다르거나 후보의 조건과 같으면 적지 않아 null
  readonly historyCondition: string | null;
  // 자세히 보고 있는 사례. 없으면 null
  readonly openedCase: CaseDiff | null;
  readonly openCase: (name: string) => void;
  readonly closeCase: () => void;
}

// 한 화면에 그림이 여덟 개라 하위 탭으로 나눈다
const TABS: readonly (readonly [CompareTab, string])[] = [[CompareTab.SUMMARY, "요약"], [CompareTab.CASES, "사례"], [CompareTab.TREND, "추이"]];

function tabOf(param: string | null): CompareTab {
  return TABS.find(([tab]: readonly [CompareTab, string]): boolean => tab === param)?.[0] ?? CompareTab.SUMMARY;
}

/** 후보와 기준을 견준 값, 고른 하위 탭, 자세히 보는 사례입니다. */
export function useEvalCompare({ skill, candidate, candidateSource, baseline, baselineSource, history }: EvalCompareProps): EvalCompareView {
  // 자세히 보는 사례는 이름으로 기억하고, 사례는 그릴 때 목록에서 찾는다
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
