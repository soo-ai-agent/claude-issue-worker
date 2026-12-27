import tableStyles from "@/components/ui/data-table.module.css";
import { NoValue } from "@/components/ui/no-value";
import { REPOSITORY } from "@/config/dashboard";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import { CRITERIA, getCriterionScore } from "@/features/eval/utils/compare";
import { makeChangeText, makePercentText } from "@/features/eval/utils/eval";
import { getChangeSign, makeConditionText } from "@/features/eval/utils/history";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./eval-board.module.css";

interface HistoryTableRowProps {
  point: EvalPoint;
  before: EvalPoint | null;
  hasCondition: boolean;
}

export function HistoryTableRow({ point, before, hasCondition }: HistoryTableRowProps) {
  return (
    <tr>
      <td>
        <a href={`https://github.com/${REPOSITORY}/commit/${point.sha}`}>
          <code>{point.sha.slice(0, 7)}</code>
        </a>
      </td>
      <td className={tableStyles.meta}>
        <time dateTime={point.at} title={getFullTimeText(point.at)}>
          {getShortTimeText(point.at)}
        </time>
      </td>
      {CRITERIA.map((criterion) => {
        const now = getCriterionScore(point.criteria, criterion);
        const was = before === null ? null : getCriterionScore(before.criteria, criterion);
        return (
          <td key={criterion} className={styles.num}>
            {now === null ? <NoValue /> : makePercentText(now)}
            <span className={styles.change} data-sign={getChangeSign(now, was)}>
              {makeChangeText(now, was)}
            </span>
          </td>
        );
      })}
      <td className={styles.num}>
        <strong>{makePercentText(point.overall)}</strong>
      </td>
      {hasCondition ? <td>{makeConditionText(point)}</td> : null}
      <td className={styles.num}>${point.costUsd.toFixed(2)}</td>
    </tr>
  );
}
