import type { JSX } from "react";
import { RateBars } from "@/features/eval/components/rate-bars";
import { getRadarPoint, makeRadarPolygon } from "@/features/eval/utils/chart";
import { makeValueText } from "@/features/eval/utils/eval";
import styles from "./criterion-radar.module.css";
import { MetricUnit, type RateRow } from "@/features/eval/types";
import type { Point } from "@/types/shared";

const MIN_CRITERIA: number = 3;
const RINGS: number[] = [0.25, 0.5, 0.75, 1];

const WIDTH: number = 320;
const CENTER: Point = { x: WIDTH / 2, y: 128 };
const RADIUS: number = 84;
const MAX_HEIGHT: number = 250;
const BOTTOM_PAD: number = 12;
const LABEL_GAP: number = 18;
const LINE_HEIGHT: number = 16;

export function CriterionRadar({ rows, hasBaseline }: { rows: RateRow[]; hasBaseline: boolean }): JSX.Element {
  if (rows.length < MIN_CRITERIA) {
    return <RateBars rows={rows} unit={MetricUnit.SCORE} isCodeName={false} />;
  }
  const candidateScores: number[] = rows.map((row: RateRow): number => row.candidate ?? 0);
  const baselineScores: number[] = rows.map((row: RateRow): number => row.baseline ?? 0);
  return (
    <figure className={styles.figure}>
      <svg className={styles.radar} viewBox={`0 0 ${WIDTH} ${getChartHeight(rows.length, hasBaseline)}`} role="img" aria-label="항목별 점수 방사형 차트">
        {RINGS.map(
          (ring: number): JSX.Element => (
            <polygon
              key={ring}
              className={styles.ring}
              points={makeRadarPolygon(
                rows.map((): number => ring),
                CENTER,
                RADIUS,
              )}
            />
          ),
        )}
        {rows.map((row: RateRow, index: number): JSX.Element => {
          const end: Point = getRadarPoint(index, rows.length, 1, CENTER, RADIUS);
          return <line key={row.key} className={styles.axis} x1={CENTER.x} y1={CENTER.y} x2={end.x} y2={end.y} />;
        })}
        {hasBaseline ? <polygon className={styles.baselineShape} points={makeRadarPolygon(baselineScores, CENTER, RADIUS)} /> : <></>}
        <polygon className={styles.candidateShape} points={makeRadarPolygon(candidateScores, CENTER, RADIUS)} />
        {rows.map(
          (row: RateRow, index: number): JSX.Element => (
            <CriterionScore key={row.key} row={row} candidateScore={candidateScores[index]} index={index} count={rows.length} hasBaseline={hasBaseline} />
          ),
        )}
      </svg>
      <figcaption className={styles.legend}>
        <span>
          <span className={styles.keyCandidate} />
          후보
        </span>
        {hasBaseline ? (
          <span>
            <span className={styles.keyBaseline} />
            기준
          </span>
        ) : (
          <></>
        )}
      </figcaption>
    </figure>
  );
}

interface CriterionScoreProps {
  row: RateRow;
  candidateScore: number;
  index: number;
  count: number;
  hasBaseline: boolean;
}

function CriterionScore({ row, candidateScore, index, count, hasBaseline }: CriterionScoreProps): JSX.Element {
  const candidateText: string = makeValueText(row.candidate, MetricUnit.SCORE);
  const baselineText: string = makeValueText(row.baseline, MetricUnit.SCORE);
  const title: string = `${row.label} · 후보 ${candidateText} · 기준 ${baselineText}`;
  const droppedPoints: number = getDroppedPoints(row);

  const dot: Point = getRadarPoint(index, count, candidateScore, CENTER, RADIUS);
  const label: Point = getLabelPoint(index, count);
  const isBaselineBelow: boolean = hasBaseline && isSideLabel(label);

  return (
    <g>
      <circle className={styles.dot} cx={dot.x} cy={dot.y} r={4}>
        <title>{title}</title>
      </circle>
      <circle className={styles.hit} cx={dot.x} cy={dot.y} r={12}>
        <title>{title}</title>
      </circle>
      <text className={styles.label} x={label.x} y={label.y} textAnchor={getLabelAnchor(label)} dominantBaseline="middle">
        <tspan>{row.label}</tspan>
        <tspan className={styles.score} x={label.x} dy={LINE_HEIGHT} data-change={droppedPoints > 0 ? "regressed" : undefined}>
          {candidateText}
          {droppedPoints > 0 && ` (▼${droppedPoints})`}
        </tspan>
        {hasBaseline && !isBaselineBelow ? <tspan className={styles.baseline}>{` · 기준 ${baselineText}`}</tspan> : <></>}
        {isBaselineBelow ? <tspan className={styles.baseline} x={label.x} dy={LINE_HEIGHT}>{`기준 ${baselineText}`}</tspan> : <></>}
      </text>
    </g>
  );
}

function getDroppedPoints({ candidate, baseline }: RateRow): number {
  if (candidate === undefined || baseline === undefined) {
    return 0;
  }
  const dropped: number = Math.round((baseline - candidate) * 100);
  return Math.max(0, dropped);
}

function getLabelPoint(index: number, count: number): Point {
  const point: Point = getRadarPoint(index, count, 1, CENTER, RADIUS + LABEL_GAP);
  const isAboveChart: boolean = point.y < CENTER.y - RADIUS;
  return isAboveChart ? { x: point.x, y: point.y - LINE_HEIGHT } : point;
}

function getLabelAnchor(label: Point): "start" | "middle" | "end" {
  if (!isSideLabel(label)) {
    return "middle";
  }
  return label.x > CENTER.x ? "start" : "end";
}

function isSideLabel(label: Point): boolean {
  return Math.abs(label.x - CENTER.x) >= 1;
}

function getChartHeight(count: number, hasBaseline: boolean): number {
  let lowestY: number = 0;
  for (let index: number = 0; index < count; index += 1) {
    const label: Point = getLabelPoint(index, count);
    const hasBaselineLine: boolean = hasBaseline && isSideLabel(label);
    lowestY = Math.max(lowestY, hasBaselineLine ? label.y + LINE_HEIGHT : label.y);
  }
  return Math.min(MAX_HEIGHT, lowestY + LINE_HEIGHT + BOTTOM_PAD);
}
