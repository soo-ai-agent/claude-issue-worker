// 비율을 가로 막대로 견준다. 막대가 후보, 세로 금이 기준이다
import { getCriterionLabel, makeDeltaText, makeValueText } from "@/features/eval/utils/eval";
import styles from "./rate-bars.module.css";
import type { MetricUnit, RateRow } from "@/features/eval/types";

interface RateBarsProps {
  rows: RateRow[];
  unit: MetricUnit;
  // 줄 이름이 평가 항목이 아니라 채점기의 코드 이름이면 true. 이름을 그대로 적는다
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

// 올랐으면 1, 내렸으면 -1, 그대로거나 견줄 값이 없으면 0. 색을 고르는 데 쓴다
function getChangeSign(row: RateRow): number {
  if (row.now === null || row.before === null) {
    return 0;
  }
  return Math.sign(row.now - row.before);
}
