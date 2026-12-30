import { getCriterionLabel, makeDeltaText, makeValueText } from "@/features/eval/utils/eval";
import styles from "./rate-bars.module.css";
import { ColumnKind, type MetricUnit, type RateRow } from "@/features/eval/types";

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
          <span className={styles.keyCandidate} />
          후보
        </li>
        <li>
          <span className={styles.keyBaseline} />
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
  const candidateText = makeValueText(row.candidate, unit);
  const baselineText = makeValueText(row.baseline, unit);
  return (
    <li
      className={styles.row}
      tabIndex={0}
      title={`${label} · 후보 ${candidateText} · 기준 ${baselineText}`}
    >
      <span
        className={styles.name}
        data-kind={isCodeName ? ColumnKind.GRADER : ColumnKind.CRITERION}
      >
        {label}
      </span>
      <span className={styles.track}>
        {row.candidate !== null && (
          <span className={styles.bar} style={{ width: makeCssPercent(row.candidate) }} />
        )}
        {row.baseline !== null && (
          <span className={styles.tick} style={{ left: makeCssPercent(row.baseline) }} />
        )}
      </span>
      <span className={styles.value}>{candidateText}</span>
      <span className={styles.delta} data-sign={getChangeSign(row)}>
        {makeDeltaText(row.candidate, row.baseline, unit)}
      </span>
    </li>
  );
}

function makeCssPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function getChangeSign(row: RateRow): number {
  if (row.candidate === null || row.baseline === null) {
    return 0;
  }
  return Math.sign(row.candidate - row.baseline);
}
