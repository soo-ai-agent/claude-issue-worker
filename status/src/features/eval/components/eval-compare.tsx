import type { JSX } from "react";

import { SubMenu } from "@/components/layouts/sub-menu";
import { EMPTY_VALUE } from "@/components/ui/no-value";
import { CaseDrawer } from "@/features/eval/components/case-drawer";
import { CompareCasesTab } from "@/features/eval/components/compare-cases-tab";
import { CompareSummary } from "@/features/eval/components/compare-summary";
import { CompareSummaryTab } from "@/features/eval/components/compare-summary-tab";
import { CompareTrendTab } from "@/features/eval/components/compare-trend-tab";
import { type EvalCompareProps, type EvalCompareView, useEvalCompare } from "@/features/eval/hooks/use-eval-compare";
import { CompareTab } from "@/features/eval/types/compare-tab";
import styles from "./eval-board.module.css";

/** 후보 결과를 기준 결과와 견준 화면입니다. 판정은 늘 위에 두고, 그림과 표는 하위 탭으로 나눠요. */
export function EvalCompare(props: EvalCompareProps): JSX.Element {
  const view: EvalCompareView = useEvalCompare(props);
  return (
    <div className={styles.stack}>
      <CompareSummary
        skill={props.skill}
        candidate={props.candidate}
        candidateSource={props.candidateSource}
        baseline={props.baseline}
        baselineSource={props.baselineSource}
        comparison={view.comparison}
        // 사례 탭을 보고 있으면 사례 탭으로 가는 링크를 두지 않는다
        casesTabTo={view.tab === CompareTab.CASES ? null : view.casesTabTo}
      />

      <SubMenu items={view.tabItems} label="Eval 하위 탭" level={2} />

      {view.tab === CompareTab.SUMMARY
        ? <CompareSummaryTab kpis={view.kpis} margin={props.candidate.margin} axes={view.comparison.axes} gateRates={view.gateRates} hasBaseline={view.comparison.comparable !== null} />
        : null}
      {view.tab === CompareTab.CASES
        ? <CompareCasesTab diffs={view.comparison.diffs} columns={view.comparison.columns} judgeRates={view.judgeRates} onOpen={view.openCase} />
        : null}
      {view.tab === CompareTab.TREND
        ? <CompareTrendTab points={view.trendPoints} history={props.history} condition={view.historyCondition} sources={view.comparison.sources} />
        : null}

      {view.openedCase === null
        ? null
        : (
          <CaseDrawer
            diff={view.openedCase}
            baselineLabel={view.comparison.baselineLabel ?? EMPTY_VALUE}
            candidateLabel={view.comparison.candidateLabel}
            onClose={view.closeCase}
          />
        )}
    </div>
  );
}
