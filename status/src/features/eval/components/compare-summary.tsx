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
  skill: string;
  candidate: EvalSummary;
  candidateSource: EvalSource;
  baseline: EvalSummary | null;
  baselineSource: EvalSource | null;
  comparison: Comparison;
  casesTabTo: string | null;
}

export function CompareSummary({
  skill,
  candidate,
  candidateSource,
  baseline,
  baselineSource,
  comparison,
  casesTabTo,
}: CompareSummaryProps) {
  return (
    <section className={styles.summary}>
      <div className={styles.summaryLine}>
        <div className={styles.summaryMain}>
          <h3>
            <code>{skill}</code>
            {baselineSource?.kind === EvalSourceKind.LATEST && baseline !== null ? (
              <span className={styles.route}>
                기준 <code>{comparison.baselineLabel}</code>
              </span>
            ) : null}
            {candidateSource.kind === EvalSourceKind.LATEST ? (
              <span className={styles.route}>
                후보 <code>{comparison.candidateLabel}</code>
              </span>
            ) : null}
          </h3>
          <div className={styles.summaryMeta}>
            <StatusBadge
              tone={comparison.needsReview ? StatusTone.FAILED : StatusTone.OK}
              label={
                comparison.needsReview ? `검토 필요 · 회귀 ${comparison.regressionCount}` : "통과"
              }
            />
            <span className={styles.condition}>
              {candidate.model} · 채점 {candidate.judgeModel} · 사례당 {candidate.runs}회
            </span>
          </div>
        </div>
        {comparison.canFix ? (
          <span className={styles.fix}>
            <FixSkillDialogButton skill={skill} />
          </span>
        ) : null}
      </div>
      {comparison.comparableBaseline === null ? null : (
        <CompareVerdict comparison={comparison} casesTabTo={casesTabTo} />
      )}
      <CompareWarnings candidate={candidate} baseline={baseline} comparison={comparison} />
    </section>
  );
}
