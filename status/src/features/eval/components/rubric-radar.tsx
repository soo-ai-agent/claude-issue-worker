import type { JSX } from "react";

import { RateBars } from "@/features/eval/components/rate-bars";
import { MetricUnit, type RateRow } from "@/features/eval/types/eval";
import { type Point, radarPoint, radarPolygon } from "@/features/eval/utils/chart";
import { criterionLabelOf, valueText } from "@/features/eval/utils/eval";
import styles from "@styles/features/eval/components/rubric-radar.module.css";

const WIDTH: number = 320;
// 아래쪽 이름 두 줄이 끝나는 곳에서 이만큼 띄우고 그림을 끝낸다
const BOTTOM_PAD: number = 12;
const LINE_HEIGHT: number = 16;
const CENTER: Point = { x: WIDTH / 2, y: 128 };
const MAX_HEIGHT: number = 250;
const RADIUS: number = 84;
const LABEL_GAP: number = 18;
const RINGS: readonly number[] = [0.25, 0.5, 0.75, 1];
// 축이 셋보다 적으면 다각형이 선이나 점이 되어 읽을 수 없다
const MIN_RADAR_AXES: number = 3;

function labelPointOf(index: number, count: number): Point {
  const end: Point = radarPoint(index, count, 1, CENTER, RADIUS + LABEL_GAP);
  // 위쪽 축의 이름은 두 줄이 꼭짓점에 겹치지 않게 한 줄만큼 올린다
  return end.y < CENTER.y - RADIUS ? { x: end.x, y: end.y - LINE_HEIGHT } : end;
}

// 후보가 기준보다 낮은 축은 떨어진 만큼을 글자로도 적는다
function dropOf(axis: RateRow): number {
  if (axis.now === null || axis.before === null) {
    return 0;
  }
  return Math.max(0, Math.round((axis.before - axis.now) * 100));
}

function anchorOf(point: Point): "start" | "middle" | "end" {
  if (Math.abs(point.x - CENTER.x) < 1) {
    return "middle";
  }
  return point.x > CENTER.x ? "start" : "end";
}

/** 기준(점선)과 후보(채움)의 기준 점수를 겹쳐 봅니다. 축이 둘 이하면 막대로 봅니다. */
export function RubricRadar({ axes, hasBaseline }: { axes: readonly RateRow[]; hasBaseline: boolean }): JSX.Element {
  if (axes.length < MIN_RADAR_AXES) {
    return <RateBars rows={axes} labelOf={criterionLabelOf} unit={MetricUnit.SCORE} />;
  }
  const count: number = axes.length;
  const labels: Point[] = axes.map((_axis: RateRow, index: number) => labelPointOf(index, count));
  // 옆으로 뻗는 이름은 기준 점수를 셋째 줄로 내린다. 한 줄에 이으면 좁은 화면에서 카드 밖으로 나간다
  const hasBaselineLine = (label: Point): boolean => hasBaseline && anchorOf(label) !== "middle";
  const height: number = Math.min(
    MAX_HEIGHT,
    Math.max(...labels.map((label: Point) => label.y + (hasBaselineLine(label) ? LINE_HEIGHT : 0))) + LINE_HEIGHT + BOTTOM_PAD,
  );
  return (
    <figure className={styles.figure}>
      <svg className={styles.radar} viewBox={`0 0 ${WIDTH} ${height}`} role="img" aria-label="항목별 점수 방사형 차트">
        {RINGS.map((ring: number) => (
          <polygon key={ring} className={styles.ring} points={radarPolygon(axes.map(() => ring), CENTER, RADIUS)} />
        ))}
        {axes.map((axis: RateRow, index: number) => {
          const end: Point = radarPoint(index, count, 1, CENTER, RADIUS);
          return <line key={axis.name} className={styles.axis} x1={CENTER.x} y1={CENTER.y} x2={end.x} y2={end.y} />;
        })}
        {hasBaseline ? <polygon className={styles.before} points={radarPolygon(axes.map((axis: RateRow) => axis.before), CENTER, RADIUS)} /> : null}
        <polygon className={styles.now} points={radarPolygon(axes.map((axis: RateRow) => axis.now), CENTER, RADIUS)} />
        {axes.map((axis: RateRow, index: number) => {
          const point: Point = radarPoint(index, count, axis.now ?? 0, CENTER, RADIUS);
          const label: Point = labels[index];
          const drop: number = hasBaseline ? dropOf(axis) : 0;
          const title: string = `${criterionLabelOf(axis.name)} · 후보 ${valueText(axis.now, MetricUnit.SCORE)} · 기준 ${valueText(axis.before, MetricUnit.SCORE)}`;
          return (
            <g key={axis.name}>
              <circle className={styles.dot} cx={point.x} cy={point.y} r={4}><title>{title}</title></circle>
              <circle className={styles.hit} cx={point.x} cy={point.y} r={12}><title>{title}</title></circle>
              <text className={styles.label} x={label.x} y={label.y} textAnchor={anchorOf(label)} dominantBaseline="middle">
                <tspan>{criterionLabelOf(axis.name)}</tspan>
                <tspan className={styles.score} x={label.x} dy={LINE_HEIGHT} data-change={drop > 0 ? "regressed" : undefined}>
                  {valueText(axis.now, MetricUnit.SCORE)}{drop > 0 ? ` (▼${drop})` : ""}
                </tspan>
                {hasBaseline && !hasBaselineLine(label)
                  ? <tspan className={styles.baseline}>{` · 기준 ${valueText(axis.before, MetricUnit.SCORE)}`}</tspan>
                  : null}
                {hasBaselineLine(label)
                  ? <tspan className={styles.baseline} x={label.x} dy={LINE_HEIGHT}>{`기준 ${valueText(axis.before, MetricUnit.SCORE)}`}</tspan>
                  : null}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className={styles.legend}>
        <span><span className={styles.keyNow} />후보</span>
        {hasBaseline ? <span><span className={styles.keyBefore} />기준</span> : null}
      </figcaption>
    </figure>
  );
}
