import type { JSX } from "react";
import { makeDelta, makeValueText } from "@/features/eval/utils/eval";
import styles from "./rate-bars.module.css";
import { ColumnKind, type Delta, type MetricUnit, type RateRow } from "@/features/eval/types";

interface RateBarsProps {
  rows: RateRow[];
  unit: MetricUnit;
  isCodeName?: boolean;
}

export function RateBars({ rows, unit, isCodeName = false }: RateBarsProps): JSX.Element {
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
        {rows.map(
          (row: RateRow): JSX.Element => (
            <RateBar key={row.key} row={row} unit={unit} isCodeName={isCodeName} />
          ),
        )}
      </ul>
    </div>
  );
}

interface RateBarProps {
  row: RateRow;
  unit: MetricUnit;
  isCodeName: boolean;
}

function RateBar({ row, unit, isCodeName }: RateBarProps): JSX.Element {
  const delta: Delta = makeDelta(row, unit);
  const candidateText: string = makeValueText(row.candidate, unit);
  const baselineText: string = makeValueText(row.baseline, unit);
  return (
    <li className={styles.row} tabIndex={0} title={`${row.label} · 후보 ${candidateText} · 기준 ${baselineText}`}>
      <span className={styles.name} data-kind={isCodeName ? ColumnKind.GRADER : ColumnKind.CRITERION}>
        {row.label}
      </span>
      <span className={styles.track}>
        {row.candidate !== undefined ? <span className={styles.bar} style={{ width: makeCssPercent(row.candidate) }} /> : <></>}
        {row.baseline !== undefined ? <span className={styles.tick} style={{ left: makeCssPercent(row.baseline) }} /> : <></>}
      </span>
      <span className={styles.value}>{candidateText}</span>
      <span className={styles.delta} data-sign={delta.sign}>
        {delta.text}
      </span>
    </li>
  );
}

function makeCssPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
