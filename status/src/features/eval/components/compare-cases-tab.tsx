import { Section } from "@/components/ui/section";
import { CaseMatrix } from "@/features/eval/components/case-matrix";
import { RateBars } from "@/features/eval/components/rate-bars";
import { RegressionHotspots } from "@/features/eval/components/regression-hotspots";
import { getCriterionLabel } from "@/features/eval/utils/eval";
import { type CaseDiff, type MatrixColumn, MetricUnit, type RateRow } from "@/features/eval/types";

interface CompareCasesTabProps {
  diffs: CaseDiff[];
  columns: MatrixColumn[];
  judgeRates: RateRow[];
  onOpen: (name: string) => void;
}

export function CompareCasesTab({ diffs, columns, judgeRates, onOpen }: CompareCasesTabProps) {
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
