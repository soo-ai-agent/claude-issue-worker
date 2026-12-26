import type { JSX } from "react";

import { Section } from "@/components/ui/section";
import { KpiCards } from "@/features/eval/components/kpi-cards";
import { RateBars } from "@/features/eval/components/rate-bars";
import { RubricRadar } from "@/features/eval/components/rubric-radar";
import type { Criterion } from "@/features/eval/types/criterion";
import type { Kpi } from "@/features/eval/types/kpi";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import type { RateRow } from "@/features/eval/types/rate-row";
import { CRITERIA } from "@/features/eval/utils/compare";
import { CRITERION_LABELS } from "@/features/eval/utils/eval";
import styles from "./eval-board.module.css";

interface CompareSummaryTabProps {
  readonly kpis: readonly Kpi[];
  readonly margin: number;
  readonly axes: readonly RateRow[];
  readonly gateRates: readonly RateRow[];
  readonly hasBaseline: boolean;
}

// 채점기 이름의 앞부분이 어느 평가 항목인지 풀어 쓴 글
const CRITERIA_TEXT: string = CRITERIA.map((criterion: Criterion): string => `${criterion} = ${CRITERION_LABELS[criterion]}`).join(", ");

/** 「요약」 탭입니다. 지표 카드, 항목별 점수, 채점기별 통과율을 봐요. */
export function CompareSummaryTab({ kpis, margin, axes, gateRates, hasBaseline }: CompareSummaryTabProps): JSX.Element {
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
          <Section title="채점기별 통과율" description={<>이름 앞부분이 평가 항목이에요: {CRITERIA_TEXT}.</>}>
            <RateBars rows={gateRates} labelOf={(name: string): string => name} unit={MetricUnit.PERCENT} isCodeName />
          </Section>
        </div>
      </div>
    </>
  );
}
