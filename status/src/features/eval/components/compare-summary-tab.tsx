import type { JSX } from "react";
import { Section } from "@/components/ui/section";
import { KpiCards } from "@/features/eval/components/kpi-cards";
import { RateBars } from "@/features/eval/components/rate-bars";
import { CriterionRadar } from "@/features/eval/components/criterion-radar";
import { CRITERIA, getCriterionScore, makeGraderRateRows } from "@/features/eval/utils/compare";
import { CRITERION_LABELS } from "@/features/eval/utils/eval";
import { makeKpis } from "@/features/eval/utils/kpi";
import styles from "./eval-board.module.css";
import type { Criterion } from "@/features/eval/types/criterion";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import type { RateRow } from "@/features/eval/types/rate-row";

const criterionTexts: string[] = CRITERIA.map((criterion: Criterion): string => `${criterion} = ${CRITERION_LABELS[criterion]}`);
const CRITERIA_TEXT: string = criterionTexts.join(", ");

interface CompareSummaryTabProps {
  candidate: EvalSummary;
  baseline: EvalSummary | null;
  columns: MatrixColumn[];
  history: EvalPoint[];
}

export function CompareSummaryTab({ candidate, baseline, columns, history }: CompareSummaryTabProps): JSX.Element {
  return (
    <>
      <KpiCards kpis={makeKpis(candidate, baseline, history)} margin={candidate.margin} />
      <div className={styles.pair}>
        <div>
          <Section title="항목별 점수" description="100점 만점이에요.">
            <CriterionRadar rows={makeCriterionRows(candidate, baseline)} hasBaseline={baseline !== null} />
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

function makeCriterionRows(candidate: EvalSummary, baseline: EvalSummary | null): RateRow[] {
  const rows = CRITERIA.map((criterion: Criterion) => ({
    name: criterion,
    candidate: getCriterionScore(candidate.criteria, criterion),
    baseline: baseline === null ? null : getCriterionScore(baseline.criteria, criterion),
  }));
  return rows.filter((row): boolean => row.candidate !== null || row.baseline !== null);
}
