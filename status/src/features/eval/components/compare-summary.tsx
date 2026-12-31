import type { JSX } from "react";
import { Link } from "react-router";

import { StatusBadge } from "@/components/ui/status-badge";
import { FixSkillButton } from "@/features/eval/components/fix-skill-button";
import styles from "./eval-board.module.css";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { EvalCase } from "@/features/eval/types/eval-case";
import type { EvalSource } from "@/features/eval/types/eval-source";
import { EvalSourceKind } from "@/features/eval/types/eval-source-kind";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import { StatusTone } from "@/types/status-tone";
import baseStyles from "@/components/ui/base.module.css";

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
  const regressionCount: number = countRegressions(diffs);
  const isReviewNeeded: boolean = regressionCount > 0 || candidate.partial;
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
            <StatusBadge tone={isReviewNeeded ? StatusTone.FAILED : StatusTone.OK} label={isReviewNeeded ? `검토 필요 · 회귀 ${regressionCount}` : "통과"} />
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
      {canCompare ? <Verdict diffs={diffs} baselineLabel={baselineLabel} casesTabTo={casesTabTo} /> : <></>}
      {candidate.partial ? (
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

function countRegressions(diffs: readonly CaseDiff[]): number {
  return diffs.reduce((sum: number, diff: CaseDiff): number => sum + diff.regressedCount, 0);
}

interface VerdictProps {
  diffs: CaseDiff[];
  baselineLabel: string;
  casesTabTo: string | null;
}

function Verdict({ diffs, baselineLabel, casesTabTo }: VerdictProps): JSX.Element {
  const regressedDiffs: CaseDiff[] = diffs.filter((diff: CaseDiff): boolean => diff.regressedCount > 0);
  if (regressedDiffs.length === 0) {
    return (
      <p className={styles.verdictLine}>
        기준 <code>{baselineLabel}</code> 결과와 견줘 떨어진 칸이 없어요.
      </p>
    );
  }
  const caseNames: string = regressedDiffs.map((diff: CaseDiff): string => diff.evalCase.name).join(", ");
  return (
    <p className={styles.verdictLine}>
      기준 <code>{baselineLabel}</code> 결과보다 <span className={baseStyles.data}>{countRegressions(diffs)}</span>칸 떨어졌어요: <span className={baseStyles.data}>{caseNames}</span>.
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
        <strong>주의</strong>견줄 수 없어요. {baseline.partial ? "기준" : "후보"} 결과가 막음이라 일부 사례만 돌았어요.
      </p>
    );
  }
  return (
    <p className={styles.warn}>
      <strong>주의</strong>조건이 달라 견주지 않았어요. 기준은 {baseline.model} · 채점 {baseline.judgeModel} · {baseline.runs}회예요.
    </p>
  );
}
