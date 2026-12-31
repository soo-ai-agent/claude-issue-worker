import type { JSX } from "react";
import { Section } from "@/components/ui/section";
import { CaseMatrix } from "@/features/eval/components/case-matrix";
import { RateBars } from "@/features/eval/components/rate-bars";
import { getColumnLabel } from "@/features/eval/utils/cell";
import { getRegressionHotspots, makeJudgeRateRows, type Hotspot } from "@/features/eval/utils/compare";
import matrixStyles from "./case-matrix.module.css";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import { MetricUnit } from "@/features/eval/types/metric-unit";

const MAX_HOTSPOTS: number = 3;

interface CompareCasesTabProps {
  candidate: EvalSummary;
  baseline: EvalSummary | null;
  columns: MatrixColumn[];
  diffs: CaseDiff[];
  onOpen: (name: string) => void;
}

export function CompareCasesTab({ candidate, baseline, columns, diffs, onOpen }: CompareCasesTabProps): JSX.Element {
  return (
    <>
      <Section title="사례 × 채점기" description="사례를 누르면 답과 채점 근거를 봐요.">
        <CaseMatrix diffs={diffs} columns={columns} onOpen={onOpen} />
        <RegressionHotspots diffs={diffs} />
      </Section>
      <Section title="항목별 채점 일관성" description="낮으면 채점 기준이 모호한 거예요.">
        <RateBars rows={makeJudgeRateRows(candidate, baseline)} unit={MetricUnit.PERCENT} />
      </Section>
    </>
  );
}

function RegressionHotspots({ diffs }: { diffs: CaseDiff[] }): JSX.Element {
  const hotspots: Hotspot[] = getRegressionHotspots(diffs).slice(0, MAX_HOTSPOTS);
  if (hotspots.length === 0) {
    return <></>;
  }
  const texts: string[] = hotspots.map((hotspot: Hotspot): string => `${getColumnLabel(hotspot.column)} ${hotspot.count}칸`);
  return (
    <p className={matrixStyles.hotspots}>
      <strong>회귀가 몰린 곳</strong> {texts.join(" · ")}
    </p>
  );
}
