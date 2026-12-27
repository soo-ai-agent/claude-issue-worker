import type { MetricUnit } from "@/features/eval/types/metric-unit";
import type { RateRow } from "@/features/eval/types/rate-row";
import { makeDeltaText, makeValueText } from "@/features/eval/utils/eval";
import styles from "./rate-bars.module.css";

interface RateBarRowProps {
  row: RateRow;
  label: string;
  unit: MetricUnit;
  isCodeName: boolean;
}

function getBarPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function RateBarRow({ row, label, unit, isCodeName }: RateBarRowProps) {
  const sign = row.now === null || row.before === null ? 0 : Math.sign(row.now - row.before);
  return (
    <li
      className={styles.row}
      tabIndex={0}
      title={`${label} · 후보 ${makeValueText(row.now, unit)} · 기준 ${makeValueText(row.before, unit)}`}
    >
      <span className={styles.name} data-kind={isCodeName ? "gate" : "axis"}>
        {label}
      </span>
      <span className={styles.track}>
        {row.now === null ? null : (
          <span className={styles.bar} style={{ width: getBarPercent(row.now) }} />
        )}
        {row.before === null ? null : (
          <span className={styles.tick} style={{ left: getBarPercent(row.before) }} />
        )}
      </span>
      <span className={styles.value}>{makeValueText(row.now, unit)}</span>
      <span className={styles.delta} data-sign={sign}>
        {makeDeltaText(row.now, row.before, unit)}
      </span>
    </li>
  );
}
