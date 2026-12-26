import type { JSX } from "react";

import tableStyles from "@/components/ui/data-table.module.css";
import { HistoryTableRow } from "@/features/eval/components/history-table-row";
import type { Criterion } from "@/features/eval/types/criterion";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import { CRITERIA } from "@/features/eval/utils/compare";
import { CRITERION_LABELS } from "@/features/eval/utils/eval";
import { newestFirstOf, sameConditionOf } from "@/features/eval/utils/history";
import styles from "./eval-board.module.css";

/** 점수 추이 표입니다. 추이 차트의 값을 글로도 읽게 합니다. */
export function HistoryTable({ history }: { readonly history: readonly EvalPoint[] }): JSX.Element {
  const newestFirst: EvalPoint[] = newestFirstOf(history);
  // 조건이 모두 같으면 표 위에 한 번만 적고 열을 두지 않는다
  const hasConditionColumn: boolean = sameConditionOf(history) === null;
  return (
    <div className={tableStyles.scroll}>
      <table className={tableStyles.table} aria-label="회차별 점수">
        <thead>
          <tr>
            <th>커밋</th>
            <th>때</th>
            {CRITERIA.map((criterion: Criterion): JSX.Element => <th key={criterion} className={styles.num}>{CRITERION_LABELS[criterion]}</th>)}
            <th className={styles.num}>종합 점수</th>
            {hasConditionColumn ? <th>조건</th> : null}
            <th className={styles.num}>비용</th>
          </tr>
        </thead>
        <tbody>
          {newestFirst.map((point: EvalPoint, index: number): JSX.Element => (
            <HistoryTableRow key={point.sha} point={point} before={newestFirst[index + 1] ?? null} hasCondition={hasConditionColumn} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
