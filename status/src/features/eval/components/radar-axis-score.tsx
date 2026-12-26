import type { JSX } from "react";

import { MetricUnit } from "@/features/eval/types/metric-unit";
import type { RateRow } from "@/features/eval/types/rate-row";
import { type Point, radarPoint } from "@/features/eval/utils/chart";
import { criterionLabelOf, valueText } from "@/features/eval/utils/eval";
import { RADAR_CENTER, RADAR_LINE_HEIGHT, RADAR_RADIUS, dropOf, hasBaselineLine, radarAnchorOf, radarLabelPointOf } from "@/features/eval/utils/radar";
import styles from "./rubric-radar.module.css";

interface RadarAxisScoreProps {
  readonly axis: RateRow;
  // 몇 번째 축인지와 축의 수. 자리를 여기서 정한다
  readonly index: number;
  readonly count: number;
  readonly hasBaseline: boolean;
}

/** 방사형 차트에서 축 하나의 점과 이름, 점수입니다. 후보가 기준보다 낮으면 떨어진 만큼을 글자로도 적어요. */
export function RadarAxisScore({ axis, index, count, hasBaseline }: RadarAxisScoreProps): JSX.Element {
  const point: Point = radarPoint(index, count, axis.now ?? 0, RADAR_CENTER, RADAR_RADIUS);
  const label: Point = radarLabelPointOf(index, count);
  const isBaselineBelow: boolean = hasBaselineLine(label, hasBaseline);
  const drop: number = hasBaseline ? dropOf(axis) : 0;
  const nowText: string = valueText(axis.now, MetricUnit.SCORE);
  const beforeText: string = valueText(axis.before, MetricUnit.SCORE);
  const title: string = `${criterionLabelOf(axis.name)} · 후보 ${nowText} · 기준 ${beforeText}`;
  return (
    <g>
      <circle className={styles.dot} cx={point.x} cy={point.y} r={4}><title>{title}</title></circle>
      <circle className={styles.hit} cx={point.x} cy={point.y} r={12}><title>{title}</title></circle>
      <text className={styles.label} x={label.x} y={label.y} textAnchor={radarAnchorOf(label)} dominantBaseline="middle">
        <tspan>{criterionLabelOf(axis.name)}</tspan>
        <tspan className={styles.score} x={label.x} dy={RADAR_LINE_HEIGHT} data-change={drop > 0 ? "regressed" : undefined}>
          {nowText}{drop > 0 ? ` (▼${drop})` : ""}
        </tspan>
        {hasBaseline && !isBaselineBelow ? <tspan className={styles.baseline}>{` · 기준 ${beforeText}`}</tspan> : null}
        {isBaselineBelow ? <tspan className={styles.baseline} x={label.x} dy={RADAR_LINE_HEIGHT}>{`기준 ${beforeText}`}</tspan> : null}
      </text>
    </g>
  );
}
