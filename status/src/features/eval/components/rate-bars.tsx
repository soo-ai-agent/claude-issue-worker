import type { JSX } from "react";
import { getCriterionLabel, getDeltaSign, makeDeltaText, makeValueText } from "@/features/eval/utils/eval";
import styles from "./rate-bars.module.css";
import { ColumnKind } from "@/features/eval/types/column-kind";
import type { MetricUnit } from "@/features/eval/types/metric-unit";
import type { RateRow } from "@/features/eval/types/rate-row";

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
            <RateBar key={row.name} row={row} unit={unit} isCodeName={isCodeName} />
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
  const label: string = isCodeName ? row.name : getCriterionLabel(row.name);
  const candidateText: string = makeValueText(row.candidate, unit);
  const baselineText: string = makeValueText(row.baseline, unit);
  return (
    <li className={styles.row} tabIndex={0} title={`${label} · 후보 ${candidateText} · 기준 ${baselineText}`}>
      <span className={styles.name} data-kind={isCodeName ? ColumnKind.GRADER : ColumnKind.CRITERION}>
        {label}
      </span>
      <span className={styles.track}>
        {row.candidate !== null ? <span className={styles.bar} style={{ width: makeCssPercent(row.candidate) }} /> : <></>}
        {row.baseline !== null ? <span className={styles.tick} style={{ left: makeCssPercent(row.baseline) }} /> : <></>}
      </span>
      <span className={styles.value}>{candidateText}</span>
      <span className={styles.delta} data-sign={getDeltaSign(row.candidate, row.baseline, unit)}>
        {makeDeltaText(row.candidate, row.baseline, unit)}
      </span>
    </li>
  );
}

function makeCssPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
