import type { JSX } from "react";
import { RATIO_RANGE, getValueRange, makeLinePath, makeLinePoints, type LineBox, type LinePoint, type ValueRange } from "@/features/eval/utils/chart";
import { isRatio } from "@/features/eval/utils/eval";
import styles from "./kpi-cards.module.css";
import { type Kpi, KpiKey, MetricUnit, Signal, type Trend } from "@/features/eval/types";

interface KpiText {
  label: string;
  hint: string;
}

const KPI_TEXTS: Record<KpiKey, KpiText> = {
  [KpiKey.ALL_GATES_PASS]: { label: "전체 통과", hint: "모든 채점을 통과한 사례의 비율" },
  [KpiKey.GATE_PASS_RATE]: { label: "채점 통과율", hint: "채점 칸 가운데 통과한 비율" },
  [KpiKey.CRITERION_SCORE]: { label: "항목 점수", hint: "세 평가 항목 점수의 평균" },
  [KpiKey.JUDGE_REPRO]: { label: "채점 일관성", hint: "세 번 채점해 판정이 같았던 비율" },
  [KpiKey.LATENCY]: { label: "실행 시간 중간값", hint: "사례 한 번에 걸린 시간의 중간값" },
  [KpiKey.COST]: { label: "비용", hint: "실행과 채점을 합친 비용" },
};

const SIGNAL_LABELS: Record<Exclude<Signal, Signal.UNKNOWN>, string> = {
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
  const { label, hint }: KpiText = KPI_TEXTS[kpi.key];
  return (
    <li className={styles.card}>
      <span className={styles.label}>{label}</span>
      <span className={styles.value}>
        {kpi.valueText}
        {kpi.unit === MetricUnit.SCORE ? <span className={styles.unit}>/100</span> : <></>}
      </span>
      <span className={styles.chips}>
        {kpi.delta.text === "" ? (
          <span className={styles.first}>견줄 결과 없음</span>
        ) : (
          <span className={styles.delta} data-tone={getDeltaTone(kpi)}>
            {kpi.delta.text}
          </span>
        )}
        {kpi.signal !== Signal.UNKNOWN ? (
          <span className={styles.signal} data-signal={kpi.signal} title={`차이가 ${marginText}%p 안이면 흔들림, 넘으면 신호예요`}>
            {SIGNAL_LABELS[kpi.signal]}
          </span>
        ) : (
          <></>
        )}
      </span>
      <small className={styles.hint}>{hint}</small>
      <Sparkline unit={kpi.unit} trend={kpi.trend} />
    </li>
  );
}

function getDeltaTone(kpi: Kpi): "good" | "bad" | "same" {
  if (kpi.delta.sign === 0) {
    return "same";
  }
  const isHigher: boolean = kpi.delta.sign > 0;
  return isHigher === kpi.isHigherBetter ? "good" : "bad";
}

const SPARK_BOX: LineBox = { width: 120, height: 32, inset: 4 };

function Sparkline({ unit, trend }: { unit: MetricUnit; trend: Trend }): JSX.Element {
  if (trend.values.length < 2) {
    return <></>;
  }
  const range: ValueRange = isRatio(unit) ? RATIO_RANGE : getValueRange(trend.values);
  const points: LinePoint[] = makeLinePoints(trend, range, SPARK_BOX);
  const endPoints: LinePoint[] = points.filter((point: LinePoint): boolean => point.isLastColumn);
  return (
    <svg className={styles.spark} viewBox={`0 0 ${SPARK_BOX.width} ${SPARK_BOX.height}`} aria-hidden="true">
      <path d={makeLinePath(points)} />
      {endPoints.map(
        (point: LinePoint): JSX.Element => (
          <circle key={point.index} cx={point.x} cy={point.y} r={3} />
        ),
      )}
    </svg>
  );
}
