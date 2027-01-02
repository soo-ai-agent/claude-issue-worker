import type { JSX } from "react";
import { Section } from "@/components/ui/section";
import { KpiCards } from "@/features/eval/components/kpi-cards";
import { RateBars } from "@/features/eval/components/rate-bars";
import { CriterionRadar } from "@/features/eval/components/criterion-radar";
import { CRITERIA, makeCriterionRows, makeGraderRateRows } from "@/features/eval/utils/compare";
import { CRITERION_LABELS } from "@/features/eval/utils/eval";
import { makeKpis } from "@/features/eval/utils/kpi";
import styles from "./eval-board.module.css";
import { type EvalPoint, type EvalScores, type EvalSummary, type MatrixColumn, MetricUnit, type Criterion } from "@/features/eval/types";

const criterionTexts: string[] = CRITERIA.map((criterion: Criterion): string => `${criterion} = ${CRITERION_LABELS[criterion]}`);
const CRITERIA_TEXT: string = criterionTexts.join(", ");

interface CompareSummaryTabProps {
  candidate: EvalSummary;
  baseline: EvalScores;
  hasBaseline: boolean;
  columns: MatrixColumn[];
  history: EvalPoint[];
}

export function CompareSummaryTab({ candidate, baseline, hasBaseline, columns, history }: CompareSummaryTabProps): JSX.Element {
  return (
    <>
      <KpiCards kpis={makeKpis(candidate, baseline, history)} margin={candidate.margin} />
      <div className={styles.pair}>
        <div>
          <Section title="항목별 점수" description="100점 만점이에요.">
            <CriterionRadar rows={makeCriterionRows(candidate.criteria, baseline.criteria)} hasBaseline={hasBaseline} />
          </Section>
        </div>
        <div>
          <Section title="채점기별 통과율" description={<>이름 앞부분이 평가 항목이에요: {CRITERIA_TEXT}.</>}>
            <RateBars rows={makeGraderRateRows(candidate, baseline, columns)} unit={MetricUnit.PERCENT} isCodeName />
          </Section>
        </div>
      </div>
    </>
  );
}
