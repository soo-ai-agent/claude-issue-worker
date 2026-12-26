import type { JSX } from "react";

import { KpiSparkline } from "@/features/eval/components/kpi-sparkline";
import type { Kpi } from "@/features/eval/types/kpi";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import { KPI_LABELS, SIGNAL_LABELS, deltaText, valueText } from "@/features/eval/utils/eval";
import { kpiToneOf } from "@/features/eval/utils/kpi";
import styles from "./kpi-cards.module.css";

/** 지표 하나의 값, 기준과의 차이, 추이 선입니다. */
export function KpiCard({ kpi, marginText }: { readonly kpi: Kpi; readonly marginText: string }): JSX.Element {
  const delta: string = deltaText(kpi.now, kpi.before, kpi.unit);
  return (
    <li className={styles.card}>
      <span className={styles.label}>{KPI_LABELS[kpi.key].label}</span>
      <span className={styles.value}>
        {valueText(kpi.now, kpi.unit)}
        {kpi.unit === MetricUnit.SCORE ? <span className={styles.unit}>/100</span> : null}
      </span>
      <span className={styles.chips}>
        {delta === "" ? <span className={styles.first}>견줄 결과 없음</span> : <span className={styles.delta} data-tone={kpiToneOf(kpi)}>{delta}</span>}
        {kpi.signal === null
          ? null
          : (
            <span className={styles.signal} data-signal={kpi.signal} title={`차이가 ${marginText}%p 안이면 흔들림, 넘으면 신호예요`}>
              {SIGNAL_LABELS[kpi.signal]}
            </span>
          )}
      </span>
      <small className={styles.hint}>{KPI_LABELS[kpi.key].hint}</small>
      <KpiSparkline kpi={kpi} />
    </li>
  );
}
