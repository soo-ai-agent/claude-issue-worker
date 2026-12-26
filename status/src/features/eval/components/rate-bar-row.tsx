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

/** 지표 하나의 이름, 막대, 값, 기준과의 차이입니다. */
export function RateBarRow({ row, label, unit, isCodeName }: RateBarRowProps): JSX.Element {
  const sign: number = row.now === null || row.before === null ? 0 : Math.sign(row.now - row.before);
  return (
    <li className={styles.row} tabIndex={0} title={`${label} · 후보 ${valueText(row.now, unit)} · 기준 ${valueText(row.before, unit)}`}>
      <span className={styles.name} data-kind={isCodeName ? "gate" : "axis"}>{label}</span>
      <span className={styles.track}>
        {/* 값에 따라 달라지는 길이와 자리는 CSS 파일에 적을 수 없어 style 로 넘긴다. SVG 로 바꾸면 막대 끝이 번져 보인다 */}
        {row.now === null ? null : <span className={styles.bar} style={{ width: widthOf(row.now) }} />}
        {row.before === null ? null : <span className={styles.tick} style={{ left: widthOf(row.before) }} />}
      </span>
      <span className={styles.value}>{valueText(row.now, unit)}</span>
      <span className={styles.delta} data-sign={sign}>{deltaText(row.now, row.before, unit)}</span>
    </li>
  );
}
