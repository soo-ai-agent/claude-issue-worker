import { KpiSparkline } from "@/features/eval/components/kpi-sparkline";
import type { Kpi } from "@/features/eval/types/kpi";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import {
  KPI_LABELS,
  SIGNAL_LABELS,
  makeDeltaText,
  makeValueText,
} from "@/features/eval/utils/eval";
import { getKpiTone } from "@/features/eval/utils/kpi";
import styles from "./kpi-cards.module.css";

export function KpiCard({ kpi, marginText }: { kpi: Kpi; marginText: string }) {
  const delta = makeDeltaText(kpi.now, kpi.before, kpi.unit);
  return (
    <li className={styles.card}>
      <span className={styles.label}>{KPI_LABELS[kpi.key].label}</span>
      <span className={styles.value}>
        {makeValueText(kpi.now, kpi.unit)}
        {kpi.unit === MetricUnit.SCORE ? <span className={styles.unit}>/100</span> : null}
      </span>
      <span className={styles.chips}>
        {delta === "" ? (
          <span className={styles.first}>견줄 결과 없음</span>
        ) : (
          <span className={styles.delta} data-tone={getKpiTone(kpi)}>
            {delta}
          </span>
        )}
        {kpi.signal === null ? null : (
          <span
            className={styles.signal}
            data-signal={kpi.signal}
            title={`차이가 ${marginText}%p 안이면 흔들림, 넘으면 신호예요`}
          >
            {SIGNAL_LABELS[kpi.signal]}
          </span>
        )}
      </span>
      <small className={styles.hint}>{KPI_LABELS[kpi.key].hint}</small>
      <KpiSparkline kpi={kpi} />
    </li>
  );
}
