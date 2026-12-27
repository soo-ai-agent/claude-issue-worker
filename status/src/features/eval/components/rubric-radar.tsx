import { RadarAxisScore } from "@/features/eval/components/radar-axis-score";
import { RateBars } from "@/features/eval/components/rate-bars";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import type { RateRow } from "@/features/eval/types/rate-row";
import { getRadarPoint, makeRadarPolygon } from "@/features/eval/utils/chart";
import { getCriterionLabel } from "@/features/eval/utils/eval";
import {
  RADAR_CENTER,
  RADAR_RADIUS,
  RADAR_WIDTH,
  getRadarHeight,
} from "@/features/eval/utils/radar";
import styles from "./rubric-radar.module.css";

const RINGS: number[] = [0.25, 0.5, 0.75, 1];
const MIN_RADAR_AXES = 3;

export function RubricRadar({ axes, hasBaseline }: { axes: RateRow[]; hasBaseline: boolean }) {
  if (axes.length < MIN_RADAR_AXES) {
    return <RateBars rows={axes} getLabel={getCriterionLabel} unit={MetricUnit.SCORE} />;
  }
  const nowPoints = makeRadarPolygon(
    axes.map((axis) => axis.now),
    RADAR_CENTER,
    RADAR_RADIUS,
  );
  const beforePoints = makeRadarPolygon(
    axes.map((axis) => axis.before),
    RADAR_CENTER,
    RADAR_RADIUS,
  );
  return (
    <figure className={styles.figure}>
      <svg
        className={styles.radar}
        viewBox={`0 0 ${RADAR_WIDTH} ${getRadarHeight(axes.length, hasBaseline)}`}
        role="img"
        aria-label="항목별 점수 방사형 차트"
      >
        {RINGS.map((ring) => (
          <polygon
            key={ring}
            className={styles.ring}
            points={makeRadarPolygon(
              Array<number>(axes.length).fill(ring),
              RADAR_CENTER,
              RADAR_RADIUS,
            )}
          />
        ))}
        {axes.map((axis, index) => {
          const end = getRadarPoint(index, axes.length, 1, RADAR_CENTER, RADAR_RADIUS);
          return (
            <line
              key={axis.name}
              className={styles.axis}
              x1={RADAR_CENTER.x}
              y1={RADAR_CENTER.y}
              x2={end.x}
              y2={end.y}
            />
          );
        })}
        {hasBaseline ? <polygon className={styles.before} points={beforePoints} /> : null}
        <polygon className={styles.now} points={nowPoints} />
        {axes.map((axis, index) => (
          <RadarAxisScore
            key={axis.name}
            axis={axis}
            index={index}
            count={axes.length}
            hasBaseline={hasBaseline}
          />
        ))}
      </svg>
      <figcaption className={styles.legend}>
        <span>
          <span className={styles.keyNow} />
          후보
        </span>
        {hasBaseline ? (
          <span>
            <span className={styles.keyBefore} />
            기준
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
