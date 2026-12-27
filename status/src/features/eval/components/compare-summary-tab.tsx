// 「요약」 탭. 숫자 카드, 평가 항목별 점수, 채점기별 통과율을 보인다
import { Section } from "@/components/ui/section";
import { KpiCards } from "@/features/eval/components/kpi-cards";
import { RateBars } from "@/features/eval/components/rate-bars";
import { RubricRadar } from "@/features/eval/components/rubric-radar";
import { CRITERIA, getCriterionScore, makeGateRateRows } from "@/features/eval/utils/compare";
import { CRITERION_LABELS } from "@/features/eval/utils/eval";
import { makeKpis } from "@/features/eval/utils/kpi";
import styles from "./eval-board.module.css";
import {
  type EvalPoint,
  type EvalSummary,
  type MatrixColumn,
  MetricUnit,
  type RateRow,
} from "@/features/eval/types";

// 예: 「detect = 결함 탐지, fp = 오탐 없음」
const CRITERIA_TEXT = CRITERIA.map(
  (criterion) => `${criterion} = ${CRITERION_LABELS[criterion]}`,
).join(", ");

interface CompareSummaryTabProps {
  candidate: EvalSummary;
  // 견줄 수 없으면 null
  baseline: EvalSummary | null;
  columns: MatrixColumn[];
  history: EvalPoint[];
}

export function CompareSummaryTab({
  candidate,
  baseline,
  columns,
  history,
}: CompareSummaryTabProps) {
  return (
    <>
      <KpiCards kpis={makeKpis(candidate, baseline, history)} margin={candidate.margin} />
      <div className={styles.pair}>
        <div>
          <Section title="항목별 점수" description="100점 만점이에요.">
            <RubricRadar
              axes={makeCriterionRows(candidate, baseline)}
              hasBaseline={baseline !== null}
            />
          </Section>
        </div>
        <div>
          <Section
            title="채점기별 통과율"
            description={<>이름 앞부분이 평가 항목이에요: {CRITERIA_TEXT}.</>}
          >
            <RateBars
              rows={makeGateRateRows(candidate, baseline, columns)}
              unit={MetricUnit.PERCENT}
              isCodeName
            />
          </Section>
        </div>
      </div>
    </>
  );
}

function makeCriterionRows(candidate: EvalSummary, baseline: EvalSummary | null): RateRow[] {
  const rows = CRITERIA.map((criterion) => ({
    name: criterion,
    now: getCriterionScore(candidate.criteria, criterion),
    before: baseline === null ? null : getCriterionScore(baseline.criteria, criterion),
  }));
  return rows.filter((row) => row.now !== null || row.before !== null);
}
