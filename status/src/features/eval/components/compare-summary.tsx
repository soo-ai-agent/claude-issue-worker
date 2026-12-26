import type { JSX } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { CompareVerdict } from "@/features/eval/components/compare-verdict";
import { CompareWarnings } from "@/features/eval/components/compare-warnings";
import { FixSkillDialogButton } from "@/features/eval/components/fix-skill-dialog-button";
import type { Comparison } from "@/features/eval/types/comparison";
import type { EvalSource } from "@/features/eval/types/eval-source";
import { EvalSourceKind } from "@/features/eval/types/eval-source-kind";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import { StatusTone } from "@/types/status-tone";
import styles from "./eval-board.module.css";

interface CompareSummaryProps {
  readonly skill: string;
  readonly candidate: EvalSummary;
  readonly candidateSource: EvalSource;
  readonly baseline: EvalSummary | null;
  readonly baselineSource: EvalSource | null;
  readonly comparison: Comparison;
  // 사례 탭으로 가는 주소. 링크를 두지 않으려면 null
  readonly casesTabTo: string | null;
}

/** 견준 결과의 판정입니다. 무엇을 무엇과 견줬고, 통과인지, 무엇이 떨어졌는지 적어요. */
export function CompareSummary({ skill, candidate, candidateSource, baseline, baselineSource, comparison, casesTabTo }: CompareSummaryProps): JSX.Element {
  return (
    <section className={styles.summary}>
      <div className={styles.summaryLine}>
        <div className={styles.summaryMain}>
          <h3>
            <code>{skill}</code>
            {/* 고르기 칸에 커밋이 보이지 않는 「기본 브랜치 최신」만 커밋을 적어 같은 값을 두 번 보이지 않게 해요 */}
            {baselineSource?.kind === EvalSourceKind.LATEST && baseline !== null
              ? <span className={styles.route}>기준 <code>{comparison.baselineLabel}</code></span>
              : null}
            {candidateSource.kind === EvalSourceKind.LATEST
              ? <span className={styles.route}>후보 <code>{comparison.candidateLabel}</code></span>
              : null}
          </h3>
          <div className={styles.summaryMeta}>
            <StatusBadge tone={comparison.needsReview ? StatusTone.FAILED : StatusTone.OK} label={comparison.needsReview ? `검토 필요 · 회귀 ${comparison.regressions}` : "통과"} />
            <span className={styles.condition}>{candidate.model} · 채점 {candidate.judgeModel} · 사례당 {candidate.runs}회</span>
          </div>
        </div>
        {comparison.canFix ? <span className={styles.fix}><FixSkillDialogButton skill={skill} /></span> : null}
      </div>
      {comparison.comparable === null ? null : <CompareVerdict comparison={comparison} casesTabTo={casesTabTo} />}
      <CompareWarnings candidate={candidate} baseline={baseline} comparison={comparison} />
    </section>
  );
}
