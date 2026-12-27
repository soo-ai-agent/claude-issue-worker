import { GraderReason } from "@/features/eval/components/grader-reason";
import { getFailedGraders } from "@/features/eval/utils/case-detail";
import { makeCellText } from "@/features/eval/utils/cell";
import styles from "./case-drawer.module.css";
import { type CaseDiff, ColumnKind } from "@/features/eval/types";

export function FailedGraders({ diff }: { diff: CaseDiff }) {
  const failed = getFailedGraders(diff);
  if (failed.length === 0) {
    return null;
  }
  return (
    <section>
      <h4>통과하지 못한 채점기</h4>
      <ul className={styles.reasons}>
        {failed.map((grader) => (
          <li key={grader.name}>
            <div className={styles.reasonHead}>
              <code>{grader.name}</code>
              <span className={styles.chip} data-failed="true">
                {makeCellText(
                  { kind: ColumnKind.GATE, name: grader.name, criterion: grader.criterion },
                  grader.passRate,
                  grader.runs,
                )}
              </span>
            </div>
            <GraderReason grader={grader} />
          </li>
        ))}
      </ul>
    </section>
  );
}
