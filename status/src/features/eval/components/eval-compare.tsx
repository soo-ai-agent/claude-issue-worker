import { useState, type JSX } from "react";
import { useSearchParams, type SetURLSearchParams } from "react-router";

import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { EMPTY_VALUE } from "@/components/ui/no-value";
import { CaseDrawer } from "@/features/eval/components/case-drawer";
import { CompareCasesTab } from "@/features/eval/components/compare-cases-tab";
import { CompareSummary } from "@/features/eval/components/compare-summary";
import { CompareSummaryTab } from "@/features/eval/components/compare-summary-tab";
import { CompareTrendTab } from "@/features/eval/components/compare-trend-tab";
import { NO_SCORES, compareCases, makeColumns } from "@/features/eval/utils/compare";
import styles from "./eval-board.module.css";
import { type CaseDiff, type Comparison, ComparisonKind, type EvalPoint, type EvalResult, type EvalScores, type EvalSource, type MatrixColumn } from "@/features/eval/types";

type CompareTab = "summary" | "cases" | "trend";

interface TabChoice {
  name: CompareTab;
  label: string;
}

const TABS: TabChoice[] = [
  { name: "summary", label: "요약" },
  { name: "cases", label: "사례" },
  { name: "trend", label: "추이" },
];

interface EvalCompareProps {
  skill: string;
  candidate: EvalResult;
  comparison: Comparison;
  sources: EvalSource[];
  history: EvalPoint[];
}

export function EvalCompare({ skill, candidate, comparison, sources, history }: EvalCompareProps): JSX.Element {
  const [searchParams]: [URLSearchParams, SetURLSearchParams] = useSearchParams();
  const [openedCaseName, setOpenedCaseName] = useState<string>("");

  const tab: CompareTab = TABS.find((found: TabChoice): boolean => found.name === searchParams.get("view"))?.name ?? "summary";

  const { summary }: EvalResult = candidate;
  const baseline: EvalScores = comparison.kind === ComparisonKind.COMPARED ? comparison.baseline.summary : NO_SCORES;
  const columns: MatrixColumn[] = makeColumns(summary, baseline);
  const diffs: CaseDiff[] = compareCases(summary, baseline, columns);
  const openedCase: CaseDiff | undefined = diffs.find((diff: CaseDiff): boolean => diff.evalCase.name === openedCaseName);

  const baselineLabel: string = comparison.kind === ComparisonKind.NO_BASELINE ? EMPTY_VALUE : comparison.baseline.label;

  function getTabLink(name: CompareTab): string {
    const nextParams: URLSearchParams = new URLSearchParams(searchParams);
    nextParams.set("view", name);
    return `?${nextParams.toString()}`;
  }

  return (
    <div className={styles.stack}>
      <CompareSummary skill={skill} candidate={candidate} comparison={comparison} diffs={diffs} casesTabTo={tab === "cases" ? "" : getTabLink("cases")} />

      <SubMenu
        items={TABS.map(
          ({ name, label }: TabChoice): SubMenuItem => ({
            to: getTabLink(name),
            label,
            isActive: (): boolean => tab === name,
          }),
        )}
        label="Eval 하위 탭"
        level={2}
      />

      {tab === "summary" ? <CompareSummaryTab candidate={summary} baseline={baseline} hasBaseline={comparison.kind === ComparisonKind.COMPARED} columns={columns} history={history} /> : <></>}
      {tab === "cases" ? <CompareCasesTab candidate={summary} baseline={baseline} columns={columns} diffs={diffs} onOpen={setOpenedCaseName} /> : <></>}
      {tab === "trend" ? <CompareTrendTab skill={skill} candidate={summary} sources={sources} history={history} /> : <></>}

      {openedCase !== undefined ? <CaseDrawer diff={openedCase} baselineLabel={baselineLabel} candidateLabel={candidate.label} onClose={(): void => setOpenedCaseName("")} /> : <></>}
    </div>
  );
}
