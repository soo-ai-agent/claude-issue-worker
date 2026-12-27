import { MetricUnit } from "@/features/eval/types/metric-unit";
import type { RateRow } from "@/features/eval/types/rate-row";
import { getRadarPoint } from "@/features/eval/utils/chart";
import { getCriterionLabel, makeValueText } from "@/features/eval/utils/eval";
import {
  RADAR_CENTER,
  RADAR_LINE_HEIGHT,
  RADAR_RADIUS,
  getScoreDrop,
  hasBaselineLine,
  getLabelAnchor,
  getRadarLabelPoint,
} from "@/features/eval/utils/radar";
import styles from "./rubric-radar.module.css";

interface RadarAxisScoreProps {
  axis: RateRow;
  index: number;
  count: number;
  hasBaseline: boolean;
}

export function RadarAxisScore({ axis, index, count, hasBaseline }: RadarAxisScoreProps) {
  const point = getRadarPoint(index, count, axis.now ?? 0, RADAR_CENTER, RADAR_RADIUS);
  const label = getRadarLabelPoint(index, count);
  const isBaselineBelow = hasBaselineLine(label, hasBaseline);
  const drop = hasBaseline ? getScoreDrop(axis) : 0;
  const nowText = makeValueText(axis.now, MetricUnit.SCORE);
  const beforeText = makeValueText(axis.before, MetricUnit.SCORE);
  const title = `${getCriterionLabel(axis.name)} · 후보 ${nowText} · 기준 ${beforeText}`;
  return (
    <g>
      <circle className={styles.dot} cx={point.x} cy={point.y} r={4}>
        <title>{title}</title>
      </circle>
      <circle className={styles.hit} cx={point.x} cy={point.y} r={12}>
        <title>{title}</title>
      </circle>
      <text
        className={styles.label}
        x={label.x}
        y={label.y}
        textAnchor={getLabelAnchor(label)}
        dominantBaseline="middle"
      >
        <tspan>{getCriterionLabel(axis.name)}</tspan>
        <tspan
          className={styles.score}
          x={label.x}
          dy={RADAR_LINE_HEIGHT}
          data-change={drop > 0 ? "regressed" : undefined}
        >
          {nowText}
          {drop > 0 ? ` (▼${drop})` : ""}
        </tspan>
        {hasBaseline && !isBaselineBelow ? (
          <tspan className={styles.baseline}>{` · 기준 ${beforeText}`}</tspan>
        ) : null}
        {isBaselineBelow ? (
          <tspan
            className={styles.baseline}
            x={label.x}
            dy={RADAR_LINE_HEIGHT}
          >{`기준 ${beforeText}`}</tspan>
        ) : null}
      </text>
    </g>
  );
}
