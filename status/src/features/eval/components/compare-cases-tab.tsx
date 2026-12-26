import type { JSX } from "react";

import { Section } from "@/components/ui/section";
import { CaseMatrix } from "@/features/eval/components/case-matrix";
import { RateBars } from "@/features/eval/components/rate-bars";
import { RegressionHotspots } from "@/features/eval/components/regression-hotspots";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import type { RateRow } from "@/features/eval/types/rate-row";
import { getCriterionLabel } from "@/features/eval/utils/eval";

interface CompareCasesTabProps {
  readonly diffs: readonly CaseDiff[];
  readonly columns: readonly MatrixColumn[];
  readonly judgeRates: readonly RateRow[];
  readonly onOpen: (name: string) => void;
}

export function CompareCasesTab({ diffs, columns, judgeRates, onOpen }: CompareCasesTabProps): JSX.Element {
  return (
    <>
      <Section title="사례 × 채점기" description="사례를 누르면 답과 채점 근거를 봐요.">
        <CaseMatrix diffs={diffs} columns={columns} onOpen={onOpen} />
        <RegressionHotspots diffs={diffs} />
      </Section>
      <Section title="항목별 채점 일관성" description="낮으면 채점 기준이 모호한 거예요.">
        <RateBars rows={judgeRates} getLabel={getCriterionLabel} unit={MetricUnit.PERCENT} />
      </Section>
    </>
  );
}
