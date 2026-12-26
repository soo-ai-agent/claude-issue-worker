import type { JSX } from "react";

import { RateBarRow } from "@/features/eval/components/rate-bar-row";
import type { MetricUnit } from "@/features/eval/types/metric-unit";
import type { RateRow } from "@/features/eval/types/rate-row";
import styles from "./rate-bars.module.css";

interface RateBarsProps {
  readonly rows: readonly RateRow[];
  readonly labelOf: (name: string) => string;
  readonly unit: MetricUnit;
  /** 이름이 채점기 이름(코드)이면 고정폭 글꼴로 씁니다. */
  readonly isCodeName?: boolean;
}

/** 0~1 지표를 줄마다 막대로 봅니다. 막대는 후보, 세로 눈금은 기준 결과입니다. */
export function RateBars({ rows, labelOf, unit, isCodeName = false }: RateBarsProps): JSX.Element {
  return (
    <div>
      <ul className={styles.legend} aria-hidden="true">
        <li><span className={styles.keyNow} />후보</li>
        <li><span className={styles.keyBefore} />기준</li>
      </ul>
      <ul className={styles.rows}>
        {rows.map((row: RateRow): JSX.Element => <RateBarRow key={row.name} row={row} label={labelOf(row.name)} unit={unit} isCodeName={isCodeName} />)}
      </ul>
    </div>
  );
}
