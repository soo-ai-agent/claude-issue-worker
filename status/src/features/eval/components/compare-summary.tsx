import type { JSX } from "react";
import { Link } from "react-router";

import { StatusBadge } from "@/components/ui/status-badge";
import { FixSkillButton } from "@/features/eval/components/fix-skill-button";
import styles from "./eval-board.module.css";
import { type CaseDiff, type EvalSource, EvalSourceKind, type EvalSummary, type EvalCase } from "@/features/eval/types";
import { StatusTone } from "@/types/shared";

interface CompareSummaryProps {
  skill: string;
  candidate: EvalSummary;
  candidateSource: EvalSource;
  candidateLabel: string;
  baseline: EvalSummary | null;
  baselineSource: EvalSource | null;
  baselineLabel: string;
  canCompare: boolean;
  diffs: CaseDiff[];
  casesTabTo: string | null;
}

export function CompareSummary({ skill, candidate, candidateSource, candidateLabel, baseline, baselineSource, baselineLabel, canCompare, diffs, casesTabTo }: CompareSummaryProps): JSX.Element {
  // 실패 로그는 기본 브랜치의 최신 결과에만 있다
  const isLatest: boolean = candidateSource.kind === EvalSourceKind.LATEST;
  const hasFailure: boolean = candidate.cases.some((evalCase: EvalCase): boolean => evalCase.failures.length > 0);
  const isBaselineLatest: boolean = baselineSource?.kind === EvalSourceKind.LATEST;

  return (
    <section className={styles.summary}>
      <div className={styles.summaryLine}>
        <div className={styles.summaryMain}>
          <h3>
            <code>{skill}</code>
            {isBaselineLatest && baseline !== null ? (
              <span className={styles.route}>
                기준 <code>{baselineLabel}</code>
              </span>
            ) : (
              <></>
            )}
            {isLatest ? (
              <span className={styles.route}>
                후보 <code>{candidateLabel}</code>
              </span>
            ) : (
              <></>
            )}
          </h3>
          <div className={styles.summaryMeta}>
            <VerdictBadge problems={candidate.problems} />
            <span className={styles.condition}>
              {candidate.model} · 채점 {candidate.judgeModel} · 사례당 {candidate.runs}회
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
      <ProblemList problems={candidate.problems ?? []} />
      {canCompare ? <BaselineChange diffs={diffs} baselineLabel={baselineLabel} casesTabTo={casesTabTo} /> : <></>}
      {candidate.partial && candidate.problems === null ? (
        <p className={styles.warn}>
          <strong>주의</strong>비용 한도나 인증 문제로 일부만 돈 결과예요.
        </p>
      ) : (
        <></>
      )}
      {!canCompare ? <CannotCompareNotice candidate={candidate} baseline={baseline} /> : <></>}
    </section>
  );
}

function VerdictBadge({ problems }: { problems: string[] | null }): JSX.Element {
  if (problems === null) {
    return <StatusBadge tone={StatusTone.IDLE} label="판정 기록 없음" />;
  }
  if (problems.length > 0) {
    return <StatusBadge tone={StatusTone.FAILED} label="막음" />;
  }
  return <StatusBadge tone={StatusTone.OK} label="통과" />;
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

function countRegressions(diffs: readonly CaseDiff[]): number {
  return diffs.reduce((sum: number, diff: CaseDiff): number => sum + diff.regressedCount, 0);
}

interface BaselineChangeProps {
  diffs: CaseDiff[];
  baselineLabel: string;
  casesTabTo: string | null;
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
      {casesTabTo !== null ? (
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

interface CannotCompareNoticeProps {
  candidate: EvalSummary;
  baseline: EvalSummary | null;
}

function CannotCompareNotice({ candidate, baseline }: CannotCompareNoticeProps): JSX.Element {
  if (baseline === null) {
    return <p className={styles.note}>견줄 기준 결과가 없어 후보만 보여 줘요.</p>;
  }
  if (candidate.partial || baseline.partial) {
    return (
      <p className={styles.warn}>
        <strong>주의</strong>견줄 수 없어요. {baseline.partial ? "기준" : "후보"} 결과가 일부 사례만 돌았어요.
      </p>
    );
  }
  return (
    <p className={styles.warn}>
      <strong>주의</strong>조건이 달라 견주지 않았어요. 기준은 {baseline.model} · 채점 {baseline.judgeModel} · {baseline.runs}회예요.
    </p>
  );
}
