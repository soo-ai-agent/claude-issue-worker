import { getCriterionLabel, makeDeltaText, makeValueText } from "@/features/eval/utils/eval";
import styles from "./rate-bars.module.css";
import type { MetricUnit, RateRow } from "@/features/eval/types";

interface RateBarsProps {
  rows: RateRow[];
  unit: MetricUnit;
  isCodeName?: boolean;
}

export function RateBars({ rows, unit, isCodeName = false }: RateBarsProps) {
  return (
    <div>
      <ul className={styles.legend} aria-hidden="true">
        <li>
          <span className={styles.keyNow} />
          후보
        </li>
        <li>
          <span className={styles.keyBefore} />
          기준
        </li>
      </ul>
      <ul className={styles.rows}>
        {rows.map((row) => (
          <RateBar key={row.name} row={row} unit={unit} isCodeName={isCodeName} />
        ))}
      </ul>
    </div>
  );
}

interface RateBarProps {
  row: RateRow;
  unit: MetricUnit;
  isCodeName: boolean;
}

function RateBar({ row, unit, isCodeName }: RateBarProps) {
  const label = isCodeName ? row.name : getCriterionLabel(row.name);
  const nowText = makeValueText(row.now, unit);
  const beforeText = makeValueText(row.before, unit);
  return (
    <li
      className={styles.row}
      tabIndex={0}
      title={`${label} · 후보 ${nowText} · 기준 ${beforeText}`}
    >
      <span className={styles.name} data-kind={isCodeName ? "gate" : "axis"}>
        {label}
      </span>
      <span className={styles.track}>
        {row.now !== null && (
          <span className={styles.bar} style={{ width: makeCssPercent(row.now) }} />
        )}
        {row.before !== null && (
          <span className={styles.tick} style={{ left: makeCssPercent(row.before) }} />
        )}
      </span>
      <span className={styles.value}>{nowText}</span>
      <span className={styles.delta} data-sign={getChangeSign(row)}>
        {makeDeltaText(row.now, row.before, unit)}
      </span>
    </li>
  );
}

function makeCssPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function getChangeSign(row: RateRow): number {
  if (row.now === null || row.before === null) {
    return 0;
  }
  return Math.sign(row.now - row.before);
}
