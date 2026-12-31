import { useState, type JSX } from "react";
import { useSearchParams } from "react-router";

import { SubMenu } from "@/components/layouts/sub-menu";
import { EMPTY_VALUE } from "@/components/ui/no-value";
import { CaseDrawer } from "@/features/eval/components/case-drawer";
import { CompareCasesTab } from "@/features/eval/components/compare-cases-tab";
import { CompareSummary } from "@/features/eval/components/compare-summary";
import { CompareSummaryTab } from "@/features/eval/components/compare-summary-tab";
import { CompareTrendTab } from "@/features/eval/components/compare-trend-tab";
import { compareCases, makeColumns } from "@/features/eval/utils/compare";
import { isSameCondition } from "@/features/eval/utils/history";
import { getSourceLabel } from "@/features/eval/utils/source";
import styles from "./eval-board.module.css";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSource } from "@/features/eval/types/eval-source";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";

type CompareTab = "summary" | "cases" | "trend";

const TABS: { name: CompareTab; label: string }[] = [
  { name: "summary", label: "요약" },
  { name: "cases", label: "사례" },
  { name: "trend", label: "추이" },
];

interface EvalCompareProps {
  skill: string;
  candidate: EvalSummary;
  candidateSource: EvalSource;
  baseline: EvalSummary | null;
  baselineSource: EvalSource | null;
  history: EvalPoint[];
}

export function EvalCompare({ skill, candidate, candidateSource, baseline, baselineSource, history }: EvalCompareProps): JSX.Element {
  const [searchParams] = useSearchParams();
  const [openedCaseName, setOpenedCaseName] = useState<string | null>(null);

  const askedTab: string | null = searchParams.get("view");
  const tab: CompareTab = TABS.find((found): boolean => found.name === askedTab)?.name ?? "summary";

  const canCompare: boolean = baseline !== null && isComparable(candidate, baseline);
  const comparedBaseline: EvalSummary | null = canCompare ? baseline : null;
  const columns: MatrixColumn[] = makeColumns(candidate, comparedBaseline);
  const diffs: CaseDiff[] = compareCases(candidate, comparedBaseline, columns);
  const openedCase: CaseDiff | undefined = diffs.find((diff: CaseDiff): boolean => diff.evalCase.name === openedCaseName);

  const candidateLabel: string = getSourceLabel(candidateSource, candidate.sha);
  const baselineLabel: string = baseline !== null && baselineSource !== null ? getSourceLabel(baselineSource, baseline.sha) : EMPTY_VALUE;

  function getTabLink(name: CompareTab): string {
    const nextParams: URLSearchParams = new URLSearchParams(searchParams);
    nextParams.set("view", name);
    return `?${nextParams.toString()}`;
  }

  return (
    <div className={styles.stack}>
      <CompareSummary
        skill={skill}
        candidate={candidate}
        candidateSource={candidateSource}
        candidateLabel={candidateLabel}
        baseline={baseline}
        baselineSource={baselineSource}
        baselineLabel={baselineLabel}
        canCompare={canCompare}
        diffs={diffs}
        casesTabTo={tab === "cases" ? null : getTabLink("cases")}
      />

      <SubMenu
        items={TABS.map(({ name, label }) => ({
          to: getTabLink(name),
          label,
          isActive: (): boolean => tab === name,
        }))}
        label="Eval 하위 탭"
        level={2}
      />

      {tab === "summary" ? <CompareSummaryTab candidate={candidate} baseline={comparedBaseline} columns={columns} history={history} /> : <></>}
      {tab === "cases" ? <CompareCasesTab candidate={candidate} baseline={comparedBaseline} columns={columns} diffs={diffs} onOpen={setOpenedCaseName} /> : <></>}
      {tab === "trend" ? <CompareTrendTab skill={skill} candidate={candidate} candidateSource={candidateSource} baselineSource={baselineSource} history={history} /> : <></>}

      {openedCase !== undefined ? <CaseDrawer diff={openedCase} baselineLabel={baselineLabel} candidateLabel={candidateLabel} onClose={(): void => setOpenedCaseName(null)} /> : <></>}
    </div>
  );
}

function isComparable(candidate: EvalSummary, baseline: EvalSummary): boolean {
  if (candidate.partial || baseline.partial) {
    return false;
  }
  return isSameCondition(candidate, baseline);
}
