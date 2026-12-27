import { EmptyState } from "@/components/ui/empty-state";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import { makeValueText } from "@/features/eval/utils/eval";
import {
  TREND_HEIGHT,
  TREND_INSET,
  TREND_PLOT_WIDTH,
  getPointLabelAnchor,
  getTrendXs,
  getTrendY,
  isLabeledPoint,
  makeTrendColumnTitle,
  makeTrendLines,
  makeTrendSeries,
} from "@/features/eval/utils/trend";
import styles from "./trend-chart.module.css";

const WIDTH = 520;
const AXIS_LABEL_WIDTH = 36;
const GRID: number[] = [0, 0.5, 1];

export function TrendChart({ points }: { points: EvalPoint[] }) {
  if (points.length < 2) {
    return (
      <EmptyState
        compact
        title="아직 기록이 하나뿐이에요."
        description="기본 브랜치 결과가 둘 이상 쌓이면 추이를 선으로 그려요."
      />
    );
  }
  const series = makeTrendSeries(points);
  const lines = makeTrendLines(series);
  const xs = getTrendXs(points.length);
  const columnWidth = xs[1] - xs[0];
  return (
    <figure className={styles.figure}>
      <ul className={styles.legend} aria-hidden="true">
        {series.map((line) => (
          <li key={line.key} data-series={line.key}>
            <span className={styles.key} />
            {line.label}
          </li>
        ))}
      </ul>
      <svg
        className={styles.chart}
        viewBox={`${-AXIS_LABEL_WIDTH} 0 ${WIDTH + AXIS_LABEL_WIDTH} ${TREND_HEIGHT + 24}`}
        role="img"
        aria-label="회차별 점수 추이. 아래 점수 추이 표에 같은 값이 있어요"
      >
        {GRID.map((value) => (
          <g key={value}>
            <line
              className={styles.grid}
              x1={TREND_INSET}
              x2={TREND_PLOT_WIDTH - TREND_INSET}
              y1={getTrendY(value)}
              y2={getTrendY(value)}
            />
            <text
              className={styles.tick}
              x={-6}
              y={getTrendY(value)}
              textAnchor="end"
              dominantBaseline="middle"
            >{`${value * 100}%`}</text>
          </g>
        ))}
        {lines.map((line) => (
          <path key={line.key} className={styles.line} data-series={line.key} d={line.path} />
        ))}
        {lines.map((line) =>
          line.end === null ? null : (
            <g key={line.key} data-series={line.key}>
              <circle className={styles.dot} cx={line.end.x} cy={line.end.y} r={4} />
              <text
                className={styles.endLabel}
                x={TREND_PLOT_WIDTH + 4}
                y={line.labelY}
                dominantBaseline="middle"
              >
                {line.label}{" "}
                <tspan className={styles.endValue}>
                  {makeValueText(line.values[points.length - 1], MetricUnit.PERCENT)}
                </tspan>
              </text>
            </g>
          ),
        )}
        {points.map((point, index) => (
          <g key={`${point.sha}-${index}`} className={styles.column}>
            <rect
              className={styles.hit}
              x={xs[index] - columnWidth / 2}
              y={0}
              width={columnWidth}
              height={TREND_HEIGHT}
            />
            <line
              className={styles.crosshair}
              x1={xs[index]}
              x2={xs[index]}
              y1={TREND_INSET}
              y2={TREND_HEIGHT - TREND_INSET}
            />
            <title>{makeTrendColumnTitle(point, series, index)}</title>
          </g>
        ))}
        {points.map((point, index) =>
          isLabeledPoint(index, points.length) ? (
            <text
              key={`${point.sha}-${index}-x`}
              className={styles.tick}
              x={xs[index]}
              y={TREND_HEIGHT + 16}
              textAnchor={getPointLabelAnchor(index, points.length)}
            >
              {point.sha.slice(0, 7)}
            </text>
          ) : null,
        )}
      </svg>
    </figure>
  );
}
