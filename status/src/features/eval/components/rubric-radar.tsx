import type { JSX } from "react";

import { RadarAxisScore } from "@/features/eval/components/radar-axis-score";
import { RateBars } from "@/features/eval/components/rate-bars";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import type { RateRow } from "@/features/eval/types/rate-row";
import { type Point, radarPoint, radarPolygon } from "@/features/eval/utils/chart";
import { criterionLabelOf } from "@/features/eval/utils/eval";
import { RADAR_CENTER, RADAR_RADIUS, RADAR_WIDTH, radarHeightOf } from "@/features/eval/utils/radar";
import styles from "./rubric-radar.module.css";

const RINGS: readonly number[] = [0.25, 0.5, 0.75, 1];
// 축이 셋보다 적으면 다각형이 선이나 점이 되어 읽을 수 없다
const MIN_RADAR_AXES: number = 3;

/** 기준(점선)과 후보(채움)의 기준 점수를 겹쳐 봅니다. 축이 둘 이하면 막대로 봅니다. */
export function RubricRadar({ axes, hasBaseline }: { readonly axes: readonly RateRow[]; readonly hasBaseline: boolean }): JSX.Element {
  if (axes.length < MIN_RADAR_AXES) {
    return <RateBars rows={axes} labelOf={criterionLabelOf} unit={MetricUnit.SCORE} />;
  }
  const nowPoints: string = radarPolygon(axes.map((axis: RateRow): number | null => axis.now), RADAR_CENTER, RADAR_RADIUS);
  const beforePoints: string = radarPolygon(axes.map((axis: RateRow): number | null => axis.before), RADAR_CENTER, RADAR_RADIUS);
  return (
    <figure className={styles.figure}>
      <svg className={styles.radar} viewBox={`0 0 ${RADAR_WIDTH} ${radarHeightOf(axes.length, hasBaseline)}`} role="img" aria-label="항목별 점수 방사형 차트">
        {RINGS.map((ring: number): JSX.Element => (
          <polygon key={ring} className={styles.ring} points={radarPolygon(Array<number>(axes.length).fill(ring), RADAR_CENTER, RADAR_RADIUS)} />
        ))}
        {axes.map((axis: RateRow, index: number): JSX.Element => {
          const end: Point = radarPoint(index, axes.length, 1, RADAR_CENTER, RADAR_RADIUS);
          return <line key={axis.name} className={styles.axis} x1={RADAR_CENTER.x} y1={RADAR_CENTER.y} x2={end.x} y2={end.y} />;
        })}
        {hasBaseline ? <polygon className={styles.before} points={beforePoints} /> : null}
        <polygon className={styles.now} points={nowPoints} />
        {axes.map((axis: RateRow, index: number): JSX.Element => (
          <RadarAxisScore key={axis.name} axis={axis} index={index} count={axes.length} hasBaseline={hasBaseline} />
        ))}
      </svg>
      <figcaption className={styles.legend}>
        <span><span className={styles.keyNow} />후보</span>
        {hasBaseline ? <span><span className={styles.keyBefore} />기준</span> : null}
      </figcaption>
    </figure>
  );
}
