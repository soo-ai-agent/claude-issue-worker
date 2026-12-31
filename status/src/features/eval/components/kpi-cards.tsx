import type { JSX } from "react";
import type { Point } from "@/types/point";
import { RATIO_RANGE, getValueRange, makeLinePath, makeLinePoints, type ValueRange } from "@/features/eval/utils/chart";
import { isRatio, makeDeltaText, makeValueText } from "@/features/eval/utils/eval";
import styles from "./kpi-cards.module.css";
import type { Kpi } from "@/features/eval/types/kpi";
import { KpiKey } from "@/features/eval/types/kpi-key";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import { Signal } from "@/features/eval/types/signal";

const KPI_LABELS: Record<KpiKey, { label: string; hint: string }> = {
  [KpiKey.ALL_GATES_PASS]: { label: "전체 통과", hint: "모든 채점을 통과한 사례의 비율" },
  [KpiKey.GATE_PASS_RATE]: { label: "채점 통과율", hint: "채점 칸 가운데 통과한 비율" },
  [KpiKey.CRITERION_SCORE]: { label: "항목 점수", hint: "세 평가 항목 점수의 평균" },
  [KpiKey.JUDGE_REPRO]: { label: "채점 일관성", hint: "세 번 채점해 판정이 같았던 비율" },
  [KpiKey.LATENCY]: { label: "실행 시간 중간값", hint: "사례 한 번에 걸린 시간의 중간값" },
  [KpiKey.COST]: { label: "비용", hint: "실행과 채점을 합친 비용" },
};

const SIGNAL_LABELS: Record<Signal, string> = {
  [Signal.SIGNAL]: "신호",
  [Signal.NOISE]: "흔들림",
};

export function KpiCards({ kpis, margin }: { kpis: Kpi[]; margin: number }): JSX.Element {
  const marginText: string = `±${Math.round(margin * 100)}`;
  return (
    <div>
      <ul className={styles.cards}>
        {kpis.map(
          (kpi: Kpi): JSX.Element => (
            <KpiCard key={kpi.key} kpi={kpi} marginText={marginText} />
          ),
        )}
      </ul>
      <p className={styles.legend}>
        <strong>▲▼</strong> 는 기준과의 차이예요. {marginText}%p 안이면 <strong>흔들림</strong>, 넘으면 <strong>신호</strong>로 봐요.
      </p>
    </div>
  );
}

function KpiCard({ kpi, marginText }: { kpi: Kpi; marginText: string }): JSX.Element {
  const { label, hint } = KPI_LABELS[kpi.key];
  const deltaText: string = makeDeltaText(kpi.candidate, kpi.baseline, kpi.unit);
  return (
    <li className={styles.card}>
      <span className={styles.label}>{label}</span>
      <span className={styles.value}>
        {makeValueText(kpi.candidate, kpi.unit)}
        {kpi.unit === MetricUnit.SCORE ? <span className={styles.unit}>/100</span> : <></>}
      </span>
      <span className={styles.chips}>
        {deltaText === "" ? (
          <span className={styles.first}>견줄 결과 없음</span>
        ) : (
          <span className={styles.delta} data-tone={getDeltaTone(kpi, deltaText)}>
            {deltaText}
          </span>
        )}
        {kpi.signal !== null ? (
          <span className={styles.signal} data-signal={kpi.signal} title={`차이가 ${marginText}%p 안이면 흔들림, 넘으면 신호예요`}>
            {SIGNAL_LABELS[kpi.signal]}
          </span>
        ) : (
          <></>
        )}
      </span>
      <small className={styles.hint}>{hint}</small>
      <Sparkline kpi={kpi} />
    </li>
  );
}

function getDeltaTone(kpi: Kpi, deltaText: string): "good" | "bad" | "same" {
  if (kpi.candidate === null || kpi.baseline === null || deltaText === "±0") {
    return "same";
  }
  const isHigher: boolean = kpi.candidate > kpi.baseline;
  return isHigher === kpi.isHigherBetter ? "good" : "bad";
}

const SPARK_WIDTH: number = 120;
const SPARK_HEIGHT: number = 32;
const SPARK_INSET: number = 4;

function Sparkline({ kpi }: { kpi: Kpi }): JSX.Element {
  const values: number[] = kpi.trend.filter((value: number | null): value is number => value !== null);
  if (values.length < 2) {
    return <></>;
  }
  const range: ValueRange = isRatio(kpi.unit) ? RATIO_RANGE : getValueRange(kpi.trend);
  const points: (Point | null)[] = makeLinePoints(kpi.trend, SPARK_WIDTH, SPARK_HEIGHT, range, SPARK_INSET);
  const lastPoint: Point | null = points[points.length - 1];
  return (
    <svg className={styles.spark} viewBox={`0 0 ${SPARK_WIDTH} ${SPARK_HEIGHT}`} aria-hidden="true">
      <path d={makeLinePath(points)} />
      {lastPoint !== null ? <circle cx={lastPoint.x} cy={lastPoint.y} r={3} /> : <></>}
    </svg>
  );
}
