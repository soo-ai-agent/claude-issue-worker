import type { JSX } from "react";

import { type Kpi, MetricUnit } from "@/features/eval/types/eval";
import { type Domain, RATIO_DOMAIN, domainOf, linePoints, pathOf, type Point } from "@/features/eval/utils/chart";
import { KPI_LABELS, SIGNAL_LABELS, deltaText, valueText } from "@/features/eval/utils/eval";
import styles from "@styles/features/eval/components/kpi-cards.module.css";

const SPARK_WIDTH: number = 120;
const SPARK_HEIGHT: number = 32;
const SPARK_INSET: number = 4;

function Sparkline({ kpi }: { kpi: Kpi }): JSX.Element | null {
  if (kpi.trend.length < 2) {
    return null;
  }
  const isRatio: boolean = kpi.unit === MetricUnit.PERCENT || kpi.unit === MetricUnit.SCORE;
  const domain: Domain = isRatio ? RATIO_DOMAIN : domainOf(kpi.trend);
  const points: (Point | null)[] = linePoints(kpi.trend, SPARK_WIDTH, SPARK_HEIGHT, domain, SPARK_INSET);
  // 값이 있는 점이 둘보다 적으면 선 없이 점 하나만 남아 읽을 수 없다
  if (points.filter((point: Point | null) => point !== null).length < 2) {
    return null;
  }
  const last: Point | null = points[points.length - 1];
  return (
    <svg className={styles.spark} viewBox={`0 0 ${SPARK_WIDTH} ${SPARK_HEIGHT}`} aria-hidden="true">
      <path d={pathOf(points)} />
      {last === null ? null : <circle cx={last.x} cy={last.y} r={3} />}
    </svg>
  );
}

// 좋아진 쪽은 지표마다 다르다. 실행 시간과 비용은 줄어야 좋다
function toneOf(kpi: Kpi): "good" | "bad" | "same" {
  if (kpi.now === null || kpi.before === null || deltaText(kpi.now, kpi.before, kpi.unit) === "±0") {
    return "same";
  }
  return (kpi.now > kpi.before) === kpi.higherIsBetter ? "good" : "bad";
}

/**
 * 후보의 지표, 기준 결과와의 차이, 기록의 추이입니다.
 *
 * @param margin - 엔진의 CLAUDE_EVAL_MARGIN. 차이가 이 안이면 흔들림으로 적습니다.
 */
export function KpiCards({ kpis, margin }: { kpis: readonly Kpi[]; margin: number }): JSX.Element {
  const marginText: string = `±${Math.round(margin * 100)}`;
  return (
    <div>
      <ul className={styles.cards}>
        {kpis.map((kpi: Kpi) => {
          const delta: string = deltaText(kpi.now, kpi.before, kpi.unit);
          return (
            <li key={kpi.key} className={styles.card}>
              <span className={styles.label}>{KPI_LABELS[kpi.key].label}</span>
              <span className={styles.value}>
                {valueText(kpi.now, kpi.unit)}
                {kpi.unit === MetricUnit.SCORE ? <span className={styles.unit}>/100</span> : null}
              </span>
              <span className={styles.chips}>
                {delta === "" ? <span className={styles.first}>견줄 결과 없음</span> : <span className={styles.delta} data-tone={toneOf(kpi)}>{delta}</span>}
                {kpi.signal === null
                  ? null
                  : (
                    <span className={styles.signal} data-signal={kpi.signal} title={`차이가 ${marginText}%p 안이면 흔들림, 넘으면 신호예요`}>
                      {SIGNAL_LABELS[kpi.signal]}
                    </span>
                  )}
              </span>
              <small className={styles.hint}>{KPI_LABELS[kpi.key].hint}</small>
              <Sparkline kpi={kpi} />
            </li>
          );
        })}
      </ul>
      <p className={styles.legend}>
        <strong>▲▼</strong> 는 기준 결과와의 차이예요. 차이가 {marginText}%p 안이면 다시 돌려도 날 만한 <strong>흔들림</strong>,
        넘으면 스킬이 정말 바뀐 <strong>신호</strong>로 봐요.
      </p>
    </div>
  );
}
