import type { JSX } from "react";

import tableStyles from "@/components/ui/data-table.module.css";
import { NoValue } from "@/components/ui/no-value";
import { REPOSITORY } from "@/config/dashboard";
import type { Criterion } from "@/features/eval/types/criterion";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import { CRITERIA } from "@/features/eval/utils/compare";
import { changeText, percentText, scoreOf } from "@/features/eval/utils/eval";
import { changeSignOf, conditionTextOf } from "@/features/eval/utils/history";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "./eval-board.module.css";

interface HistoryTableRowProps {
  readonly point: EvalPoint;
  // 바로 앞 회차. 첫 회차면 null
  readonly before: EvalPoint | null;
  readonly hasCondition: boolean;
}

/** 회차 하나의 점수와, 바로 앞 회차보다 바뀐 만큼입니다. */
export function HistoryTableRow({ point, before, hasCondition }: HistoryTableRowProps): JSX.Element {
  return (
    <tr>
      <td><a href={`https://github.com/${REPOSITORY}/commit/${point.sha}`}><code>{point.sha.slice(0, 7)}</code></a></td>
      <td className={tableStyles.meta}>
        <time dateTime={point.at} title={fullTimeText(point.at)}>{shortTimeText(point.at)}</time>
      </td>
      {CRITERIA.map((criterion: Criterion): JSX.Element => {
        const now: number | null = scoreOf(point.criteria, criterion);
        const was: number | null = before === null ? null : scoreOf(before.criteria, criterion);
        return (
          <td key={criterion} className={styles.num}>
            {now === null ? <NoValue /> : percentText(now)}
            <span className={styles.change} data-sign={changeSignOf(now, was)}>{changeText(now, was)}</span>
          </td>
        );
      })}
      <td className={styles.num}><strong>{point.overall === null ? <NoValue /> : percentText(point.overall)}</strong></td>
      {hasCondition ? <td>{conditionTextOf(point)}</td> : null}
      <td className={styles.num}>${point.costUsd.toFixed(2)}</td>
    </tr>
  );
}
