import { SubMenu } from "@/components/layouts/sub-menu";
import { EMPTY_VALUE } from "@/components/ui/no-value";
import { CaseDrawer } from "@/features/eval/components/case-drawer";
import { CompareCasesTab } from "@/features/eval/components/compare-cases-tab";
import { CompareSummary } from "@/features/eval/components/compare-summary";
import { CompareSummaryTab } from "@/features/eval/components/compare-summary-tab";
import { CompareTrendTab } from "@/features/eval/components/compare-trend-tab";
import { type EvalCompareProps, useEvalCompare } from "@/features/eval/hooks/use-eval-compare";
import { CompareTab } from "@/features/eval/types/compare-tab";
import styles from "./eval-board.module.css";

export function EvalCompare(props: EvalCompareProps) {
  const view = useEvalCompare(props);
  return (
    <div className={styles.stack}>
      <CompareSummary
        skill={props.skill}
        candidate={props.candidate}
        candidateSource={props.candidateSource}
        baseline={props.baseline}
        baselineSource={props.baselineSource}
        comparison={view.comparison}
        casesTabTo={view.tab === CompareTab.CASES ? null : view.casesTabTo}
      />

      <SubMenu items={view.tabItems} label="Eval 하위 탭" level={2} />

      {view.tab === CompareTab.SUMMARY ? (
        <CompareSummaryTab
          kpis={view.kpis}
          margin={props.candidate.margin}
          axes={view.comparison.axes}
          gateRates={view.gateRates}
          hasBaseline={view.comparison.comparableBaseline !== null}
        />
      ) : null}
      {view.tab === CompareTab.CASES ? (
        <CompareCasesTab
          diffs={view.comparison.diffs}
          columns={view.comparison.columns}
          judgeRates={view.judgeRates}
          onOpen={view.openCase}
        />
      ) : null}
      {view.tab === CompareTab.TREND ? (
        <CompareTrendTab
          points={view.trendPoints}
          history={props.history}
          condition={view.historyCondition}
          sources={view.comparison.resultPaths}
        />
      ) : null}

      {view.openedCase === null ? null : (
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
