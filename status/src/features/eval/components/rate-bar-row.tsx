import type { JSX } from "react";

import type { MetricUnit } from "@/features/eval/types/metric-unit";
import type { RateRow } from "@/features/eval/types/rate-row";
import { deltaText, valueText } from "@/features/eval/utils/eval";
import styles from "./rate-bars.module.css";

interface RateBarRowProps {
  readonly row: RateRow;
  readonly label: string;
  readonly unit: MetricUnit;
  readonly isCodeName: boolean;
}

function widthOf(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function RateBarRow({ row, label, unit, isCodeName }: RateBarRowProps): JSX.Element {
  const sign: number = row.now === null || row.before === null ? 0 : Math.sign(row.now - row.before);
  return (
    <li className={styles.row} tabIndex={0} title={`${label} · 후보 ${valueText(row.now, unit)} · 기준 ${valueText(row.before, unit)}`}>
      <span className={styles.name} data-kind={isCodeName ? "gate" : "axis"}>{label}</span>
      <span className={styles.track}>
        {row.now === null ? null : <span className={styles.bar} style={{ width: widthOf(row.now) }} />}
        {row.before === null ? null : <span className={styles.tick} style={{ left: widthOf(row.before) }} />}
      </span>
      <span className={styles.value}>{valueText(row.now, unit)}</span>
      <span className={styles.delta} data-sign={sign}>{deltaText(row.now, row.before, unit)}</span>
    </li>
  );
}
