// 후보와 기준을 견준 결과. 위에는 결론을, 아래에는 요약, 사례, 추이 탭을 보인다
import { useState } from "react";
import { useSearchParams } from "react-router-dom";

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
import type { EvalPoint, EvalSource, EvalSummary } from "@/features/eval/types";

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

export function EvalCompare({
  skill,
  candidate,
  candidateSource,
  baseline,
  baselineSource,
  history,
}: EvalCompareProps) {
  const [searchParams] = useSearchParams();
  const [openedCaseName, setOpenedCaseName] = useState<string | null>(null);

  const askedTab = searchParams.get("view");
  const tab = TABS.find((found) => found.name === askedTab)?.name ?? "summary";

  // 둘 다 끝까지 돌았고 조건이 같을 때만 견준다. 아니면 후보만 보여 준다
  const canCompare = baseline !== null && isComparable(candidate, baseline);
  const comparedBaseline = canCompare ? baseline : null;
  const columns = makeColumns(candidate, comparedBaseline);
  const diffs = compareCases(candidate, comparedBaseline, columns);
  const openedCase = diffs.find((diff) => diff.evalCase.name === openedCaseName);

  const candidateLabel = getSourceLabel(candidateSource, candidate.sha);
  const hasBaseline = baseline !== null && baselineSource !== null;
  const baselineLabel = hasBaseline ? getSourceLabel(baselineSource, baseline.sha) : EMPTY_VALUE;

  function getTabLink(name: CompareTab): string {
    const nextParams = new URLSearchParams(searchParams);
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
          isActive: () => tab === name,
        }))}
        label="Eval 하위 탭"
        level={2}
      />

      {tab === "summary" && (
        <CompareSummaryTab
          candidate={candidate}
          baseline={comparedBaseline}
          columns={columns}
          history={history}
        />
      )}
      {tab === "cases" && (
        <CompareCasesTab
          candidate={candidate}
          baseline={comparedBaseline}
          columns={columns}
          diffs={diffs}
          onOpen={setOpenedCaseName}
        />
      )}
      {tab === "trend" && (
        <CompareTrendTab
          skill={skill}
          candidate={candidate}
          candidateSource={candidateSource}
          baselineSource={baselineSource}
          history={history}
        />
      )}

      {openedCase !== undefined && (
        <CaseDrawer
          diff={openedCase}
          baselineLabel={baselineLabel}
          candidateLabel={candidateLabel}
          onClose={() => setOpenedCaseName(null)}
        />
      )}
    </div>
  );
}

function isComparable(candidate: EvalSummary, baseline: EvalSummary): boolean {
  if (candidate.partial || baseline.partial) {
    return false;
  }
  return isSameCondition(candidate, baseline);
}
