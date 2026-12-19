import type { JSX } from "react";

import { MetricUnit, type RateRow } from "@/features/eval/types/eval";
import { deltaText, valueText } from "@/features/eval/utils/eval";
import styles from "@styles/features/eval/components/rate-bars.module.css";

interface RateBarsProps {
  readonly rows: readonly RateRow[];
  readonly labelOf: (name: string) => string;
  readonly unit: MetricUnit;
  /** 이름이 채점기 이름(코드)이면 고정폭 글꼴로 씁니다. */
  readonly isCodeName?: boolean;
}

function widthOf(value: number | null): string {
  return `${Math.round((value ?? 0) * 100)}%`;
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
        {rows.map((row: RateRow) => {
          const delta: string = deltaText(row.now, row.before, unit);
          const label: string = labelOf(row.name);
          return (
            <li
              key={row.name}
              className={styles.row}
              tabIndex={0}
              title={`${label} · 후보 ${valueText(row.now, unit)} · 기준 ${valueText(row.before, unit)}`}
            >
              <span className={styles.name} data-kind={isCodeName ? "gate" : "axis"}>{label}</span>
              <span className={styles.track}>
                {row.now === null ? null : <span className={styles.bar} style={{ width: widthOf(row.now) }} />}
                {row.before === null ? null : <span className={styles.tick} style={{ left: widthOf(row.before) }} />}
              </span>
              <span className={styles.value}>{valueText(row.now, unit)}</span>
              <span className={styles.delta} data-sign={row.now === null || row.before === null ? 0 : Math.sign(row.now - row.before)}>
                {delta}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
