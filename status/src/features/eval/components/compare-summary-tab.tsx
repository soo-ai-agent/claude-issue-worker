import { Section } from "@/components/ui/section";
import { KpiCards } from "@/features/eval/components/kpi-cards";
import { RateBars } from "@/features/eval/components/rate-bars";
import { RubricRadar } from "@/features/eval/components/rubric-radar";
import type { Kpi } from "@/features/eval/types/kpi";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import type { RateRow } from "@/features/eval/types/rate-row";
import { CRITERIA } from "@/features/eval/utils/compare";
import { CRITERION_LABELS } from "@/features/eval/utils/eval";
import styles from "./eval-board.module.css";

interface CompareSummaryTabProps {
  kpis: Kpi[];
  margin: number;
  axes: RateRow[];
  gateRates: RateRow[];
  hasBaseline: boolean;
}

const CRITERIA_TEXT = CRITERIA.map(
  (criterion) => `${criterion} = ${CRITERION_LABELS[criterion]}`,
).join(", ");

export function CompareSummaryTab({
  kpis,
  margin,
  axes,
  gateRates,
  hasBaseline,
}: CompareSummaryTabProps) {
  return (
    <>
      <KpiCards kpis={kpis} margin={margin} />
      <div className={styles.pair}>
        <div>
          <Section title="항목별 점수" description="100점 만점이에요.">
            <RubricRadar axes={axes} hasBaseline={hasBaseline} />
          </Section>
        </div>
        <div>
          <Section
            title="채점기별 통과율"
            description={<>이름 앞부분이 평가 항목이에요: {CRITERIA_TEXT}.</>}
          >
            <RateBars
              rows={gateRates}
              getLabel={(name) => name}
              unit={MetricUnit.PERCENT}
              isCodeName
            />
          </Section>
        </div>
      </div>
    </>
  );
}
