import type { JSX } from "react";
import { Link } from "react-router";

import { StatusBadge } from "@/components/ui/status-badge";
import { FixSkillButton } from "@/features/eval/components/fix-skill-button";
import styles from "./eval-board.module.css";
import { type CaseDiff, type Comparison, ComparisonKind, type EvalCase, type EvalResult, EvalSourceKind, type EvalSummary, Verdict } from "@/features/eval/types";
import { StatusTone } from "@/types/shared";

interface VerdictBadge {
  tone: StatusTone;
  label: string;
}

const VERDICT_BADGES: Record<Verdict, VerdictBadge> = {
  [Verdict.PASSED]: { tone: StatusTone.OK, label: "통과" },
  [Verdict.BLOCKED]: { tone: StatusTone.FAILED, label: "막음" },
  [Verdict.UNKNOWN]: { tone: StatusTone.IDLE, label: "판정 기록 없음" },
};

interface CompareSummaryProps {
  skill: string;
  candidate: EvalResult;
  comparison: Comparison;
  diffs: CaseDiff[];
  casesTabTo: string;
}

export function CompareSummary({ skill, candidate, comparison, diffs, casesTabTo }: CompareSummaryProps): JSX.Element {
  // 실패 로그는 기본 브랜치의 최신 결과에만 있다
  const isLatest: boolean = candidate.source.kind === EvalSourceKind.LATEST;
  const { summary }: EvalResult = candidate;
  const hasFailure: boolean = summary.cases.some((evalCase: EvalCase): boolean => evalCase.hasFailure);

  return (
    <section className={styles.summary}>
      <div className={styles.summaryLine}>
        <div className={styles.summaryMain}>
          <h3>
            <code>{skill}</code>
            {comparison.kind !== ComparisonKind.NO_BASELINE && comparison.baseline.source.kind === EvalSourceKind.LATEST ? (
              <span className={styles.route}>
                기준 <code>{comparison.baseline.label}</code>
              </span>
            ) : (
              <></>
            )}
            {isLatest ? (
              <span className={styles.route}>
                후보 <code>{candidate.label}</code>
              </span>
            ) : (
              <></>
            )}
          </h3>
          <div className={styles.summaryMeta}>
            <StatusBadge {...VERDICT_BADGES[summary.verdict]} />
            <span className={styles.condition}>
              {summary.model} · 채점 {summary.judgeModel} · 사례당 {summary.runs}회
            </span>
          </div>
        </div>
        {isLatest && hasFailure ? (
          <span className={styles.fix}>
            <FixSkillButton skill={skill} />
          </span>
        ) : (
          <></>
        )}
      </div>
      <ProblemList problems={summary.problems} />
      {summary.isPartial && summary.verdict === Verdict.UNKNOWN ? (
        <p className={styles.warn}>
          <strong>주의</strong>비용 한도나 인증 문제로 일부만 돈 결과예요.
        </p>
      ) : (
        <></>
      )}
      <ComparisonNotice comparison={comparison} diffs={diffs} casesTabTo={casesTabTo} />
    </section>
  );
}

function ProblemList({ problems }: { problems: string[] }): JSX.Element {
  if (problems.length === 0) {
    return <></>;
  }
  return (
    <ul className={styles.problems} aria-label="막은 까닭">
      {problems.map(
        (problem: string): JSX.Element => (
          <li key={problem}>{problem}</li>
        ),
      )}
    </ul>
  );
}

interface ComparisonNoticeProps {
  comparison: Comparison;
  diffs: CaseDiff[];
  casesTabTo: string;
}

function ComparisonNotice({ comparison, diffs, casesTabTo }: ComparisonNoticeProps): JSX.Element {
  switch (comparison.kind) {
    case ComparisonKind.NO_BASELINE:
      return <p className={styles.note}>견줄 기준 결과가 없어 후보만 보여 줘요.</p>;
    case ComparisonKind.COMPARED:
      return <BaselineChange diffs={diffs} baselineLabel={comparison.baseline.label} casesTabTo={casesTabTo} />;
    case ComparisonKind.PARTIAL:
      return (
        <p className={styles.warn}>
          <strong>주의</strong>견줄 수 없어요. {comparison.baseline.summary.isPartial ? "기준" : "후보"} 결과가 일부 사례만 돌았어요.
        </p>
      );
    case ComparisonKind.OTHER_CONDITION:
      return <OtherConditionNotice baseline={comparison.baseline.summary} />;
  }
}

function OtherConditionNotice({ baseline }: { baseline: EvalSummary }): JSX.Element {
  return (
    <p className={styles.warn}>
      <strong>주의</strong>조건이 달라 견주지 않았어요. 기준은 {baseline.model} · 채점 {baseline.judgeModel} · {baseline.runs}회예요.
    </p>
  );
}

function countRegressions(diffs: readonly CaseDiff[]): number {
  return diffs.reduce((sum: number, diff: CaseDiff): number => sum + diff.regressedCount, 0);
}

interface BaselineChangeProps {
  diffs: CaseDiff[];
  baselineLabel: string;
  casesTabTo: string;
}

function BaselineChange({ diffs, baselineLabel, casesTabTo }: BaselineChangeProps): JSX.Element {
  const regressedDiffs: CaseDiff[] = diffs.filter((diff: CaseDiff): boolean => diff.regressedCount > 0);
  if (regressedDiffs.length === 0) {
    return (
      <p className={styles.baselineChange}>
        기준 <code>{baselineLabel}</code> 결과와 견줘 떨어진 칸이 없어요.
      </p>
    );
  }
  const caseNames: string = regressedDiffs.map((diff: CaseDiff): string => diff.evalCase.name).join(", ");
  return (
    <p className={styles.baselineChange}>
      기준 <code>{baselineLabel}</code> 결과보다 <span className="data">{countRegressions(diffs)}</span>칸 떨어졌어요: <span className="data">{caseNames}</span>.
      {casesTabTo !== "" ? (
        <>
          {" "}
          <Link to={casesTabTo}>사례 탭에서 근거 보기</Link>
        </>
      ) : (
        <></>
      )}
    </p>
  );
}
