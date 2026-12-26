import type { JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import type { TrendSeries } from "@/features/eval/types/trend-series";
import { RATIO_DOMAIN, linePoints, pathOf, type Point, spreadLabels } from "@/features/eval/utils/chart";
import { valueText } from "@/features/eval/utils/eval";
import { trendColumnTitleOf, trendSeriesOf } from "@/features/eval/utils/trend";
import styles from "./trend-chart.module.css";

const WIDTH: number = 520;
const HEIGHT: number = 200;
const PLOT_WIDTH: number = 400;
const INSET: number = 10;
// 왼쪽 눈금 글자 자리
const GUTTER: number = 36;
const LABEL_GAP: number = 18;
// 점이 이만큼 이하면 가운데 회차의 커밋도 x 축에 적는다
const MAX_LABELED_POINTS: number = 5;
const GRID: readonly number[] = [0, 0.5, 1];

/** 기록마다 전체 점수와 평가 항목 점수의 추이입니다. 선 끝에 이름을 붙이고, 세로 칸에 마우스를 올리면 그 회차의 값을 모두 봅니다. */
export function TrendChart({ points }: { readonly points: readonly EvalPoint[] }): JSX.Element {
  if (points.length < 2) {
    return <EmptyState compact title="아직 기록이 하나뿐이에요." description="기본 브랜치 결과가 둘 이상 쌓이면 추이를 선으로 그려요." />;
  }
  const series: TrendSeries[] = trendSeriesOf(points);
  const lines: (Point | null)[][] = series.map((line: TrendSeries): (Point | null)[] => linePoints(line.values, PLOT_WIDTH, HEIGHT, RATIO_DOMAIN, INSET));
  const ends: (Point | null)[] = lines.map((line: (Point | null)[]): Point | null => line[line.length - 1]);
  const labelYs: number[] = spreadLabels(ends.map((end: Point | null): number => end?.y ?? HEIGHT), LABEL_GAP);
  const xs: number[] = linePoints(points.map((): number => 0), PLOT_WIDTH, HEIGHT, RATIO_DOMAIN, INSET).map((point: Point | null): number => point?.x ?? 0);
  const step: number = xs.length > 1 ? xs[1] - xs[0] : PLOT_WIDTH;
  return (
    <figure className={styles.figure}>
      <ul className={styles.legend} aria-hidden="true">
        {series.map((line: TrendSeries): JSX.Element => <li key={line.key} data-series={line.key}><span className={styles.key} />{line.label}</li>)}
      </ul>
      <svg className={styles.chart} viewBox={`${-GUTTER} 0 ${WIDTH + GUTTER} ${HEIGHT + 24}`} role="img" aria-label="회차별 점수 추이. 아래 점수 추이 표에 같은 값이 있어요">
        {GRID.map((value: number): JSX.Element => {
          const y: number = INSET + (1 - value) * (HEIGHT - INSET * 2);
          return (
            <g key={value}>
              <line className={styles.grid} x1={INSET} x2={PLOT_WIDTH - INSET} y1={y} y2={y} />
              <text className={styles.tick} x={-6} y={y} textAnchor="end" dominantBaseline="middle">{`${value * 100}%`}</text>
            </g>
          );
        })}
        {lines.map((line: (Point | null)[], index: number): JSX.Element => (
          <path key={series[index].key} className={styles.line} data-series={series[index].key} d={pathOf(line)} />
        ))}
        {ends.map((end: Point | null, index: number): JSX.Element | null => end === null
          ? null
          : (
            <g key={series[index].key} data-series={series[index].key}>
              <circle className={styles.dot} cx={end.x} cy={end.y} r={4} />
              <text className={styles.endLabel} x={PLOT_WIDTH + 4} y={labelYs[index]} dominantBaseline="middle">
                {series[index].label} <tspan className={styles.endValue}>{valueText(series[index].values[points.length - 1], MetricUnit.PERCENT)}</tspan>
              </text>
            </g>
          ))}
        {points.map((point: EvalPoint, index: number): JSX.Element => (
          <g key={`${point.sha}-${index}`} className={styles.column}>
            <rect className={styles.hit} x={xs[index] - step / 2} y={0} width={step} height={HEIGHT} />
            <line className={styles.crosshair} x1={xs[index]} x2={xs[index]} y1={INSET} y2={HEIGHT - INSET} />
            <title>{trendColumnTitleOf(point, series, index)}</title>
          </g>
        ))}
        {points.map((point: EvalPoint, index: number): JSX.Element | null => {
          const isEdge: boolean = index === 0 || index === points.length - 1;
          if (!isEdge && points.length > MAX_LABELED_POINTS) {
            return null;
          }
          const anchor: "start" | "middle" | "end" = index === 0 ? "start" : index === points.length - 1 ? "end" : "middle";
          return <text key={`${point.sha}-${index}-x`} className={styles.tick} x={xs[index]} y={HEIGHT + 16} textAnchor={anchor}>{point.sha.slice(0, 7)}</text>;
        })}
      </svg>
    </figure>
  );
}
