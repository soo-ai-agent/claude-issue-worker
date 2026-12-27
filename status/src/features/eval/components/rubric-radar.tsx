// 평가 항목별 점수를 그린 방사형 차트. 항목이 셋보다 적으면 도형이 안 되어 막대로 보인다
import { RateBars } from "@/features/eval/components/rate-bars";
import { type Point, getRadarPoint, makeRadarPolygon } from "@/features/eval/utils/chart";
import { getCriterionLabel, makeValueText } from "@/features/eval/utils/eval";
import styles from "./rubric-radar.module.css";
import { MetricUnit, type RateRow } from "@/features/eval/types";

const MIN_AXES = 3;
// 25점, 50점, 75점, 100점 자리의 눈금
const RINGS = [0.25, 0.5, 0.75, 1];

const WIDTH = 320;
const CENTER: Point = { x: WIDTH / 2, y: 128 };
const RADIUS = 84;
const MAX_HEIGHT = 250;
const BOTTOM_PAD = 12;
const LABEL_GAP = 18;
const LINE_HEIGHT = 16;

export function RubricRadar({ axes, hasBaseline }: { axes: RateRow[]; hasBaseline: boolean }) {
  if (axes.length < MIN_AXES) {
    return <RateBars rows={axes} unit={MetricUnit.SCORE} />;
  }
  const nowScores = axes.map((axis) => axis.now);
  const beforeScores = axes.map((axis) => axis.before);
  return (
    <figure className={styles.figure}>
      <svg
        className={styles.radar}
        viewBox={`0 0 ${WIDTH} ${getChartHeight(axes.length, hasBaseline)}`}
        role="img"
        aria-label="항목별 점수 방사형 차트"
      >
        {RINGS.map((ring) => (
          <polygon
            key={ring}
            className={styles.ring}
            points={makeRadarPolygon(
              axes.map(() => ring),
              CENTER,
              RADIUS,
            )}
          />
        ))}
        {axes.map((axis, index) => {
          const end = getRadarPoint(index, axes.length, 1, CENTER, RADIUS);
          return (
            <line
              key={axis.name}
              className={styles.axis}
              x1={CENTER.x}
              y1={CENTER.y}
              x2={end.x}
              y2={end.y}
            />
          );
        })}
        {hasBaseline && (
          <polygon
            className={styles.before}
            points={makeRadarPolygon(beforeScores, CENTER, RADIUS)}
          />
        )}
        <polygon className={styles.now} points={makeRadarPolygon(nowScores, CENTER, RADIUS)} />
        {axes.map((axis, index) => (
          <AxisScore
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
        {hasBaseline && (
          <span>
            <span className={styles.keyBefore} />
            기준
          </span>
        )}
      </figcaption>
    </figure>
  );
}

interface AxisScoreProps {
  axis: RateRow;
  index: number;
  count: number;
  hasBaseline: boolean;
}

// 축 하나의 점과 그 옆의 이름, 점수
function AxisScore({ axis, index, count, hasBaseline }: AxisScoreProps) {
  const name = getCriterionLabel(axis.name);
  const nowText = makeValueText(axis.now, MetricUnit.SCORE);
  const beforeText = makeValueText(axis.before, MetricUnit.SCORE);
  const title = `${name} · 후보 ${nowText} · 기준 ${beforeText}`;
  const droppedPoints = hasBaseline ? getDroppedPoints(axis) : 0;

  const dot = getRadarPoint(index, count, axis.now ?? 0, CENTER, RADIUS);
  const label = getLabelPoint(index, count);
  const isBaselineBelow = hasBaseline && isSideLabel(label);

  return (
    <g>
      <circle className={styles.dot} cx={dot.x} cy={dot.y} r={4}>
        <title>{title}</title>
      </circle>
      <circle className={styles.hit} cx={dot.x} cy={dot.y} r={12}>
        <title>{title}</title>
      </circle>
      <text
        className={styles.label}
        x={label.x}
        y={label.y}
        textAnchor={getLabelAnchor(label)}
        dominantBaseline="middle"
      >
        <tspan>{name}</tspan>
        <tspan
          className={styles.score}
          x={label.x}
          dy={LINE_HEIGHT}
          data-change={droppedPoints > 0 ? "regressed" : undefined}
        >
          {nowText}
          {droppedPoints > 0 && ` (▼${droppedPoints})`}
        </tspan>
        {hasBaseline && !isBaselineBelow && (
          <tspan className={styles.baseline}>{` · 기준 ${beforeText}`}</tspan>
        )}
        {isBaselineBelow && (
          <tspan
            className={styles.baseline}
            x={label.x}
            dy={LINE_HEIGHT}
          >{`기준 ${beforeText}`}</tspan>
        )}
      </text>
    </g>
  );
}

// 기준보다 몇 점 떨어졌는지. 오르거나 견줄 점수가 없으면 0
function getDroppedPoints(axis: RateRow): number {
  if (axis.now === null || axis.before === null) {
    return 0;
  }
  const dropped = Math.round((axis.before - axis.now) * 100);
  return Math.max(0, dropped);
}

function getLabelPoint(index: number, count: number): Point {
  const point = getRadarPoint(index, count, 1, CENTER, RADIUS + LABEL_GAP);
  const isAboveChart = point.y < CENTER.y - RADIUS;
  // 맨 위의 이름은 두 줄이라 도형에 닿지 않게 한 줄만큼 올린다
  return isAboveChart ? { x: point.x, y: point.y - LINE_HEIGHT } : point;
}

function getLabelAnchor(label: Point): "start" | "middle" | "end" {
  if (!isSideLabel(label)) {
    return "middle";
  }
  return label.x > CENTER.x ? "start" : "end";
}

// 도형의 왼쪽이나 오른쪽에 놓인 이름인지. 옆은 자리가 좁아 기준 점수를 다음 줄에 적는다
function isSideLabel(label: Point): boolean {
  return Math.abs(label.x - CENTER.x) >= 1;
}

// 가장 아래에 놓인 글이 잘리지 않을 높이
function getChartHeight(count: number, hasBaseline: boolean): number {
  let lowestY = 0;
  for (let index = 0; index < count; index += 1) {
    const label = getLabelPoint(index, count);
    const hasBaselineLine = hasBaseline && isSideLabel(label);
    lowestY = Math.max(lowestY, hasBaselineLine ? label.y + LINE_HEIGHT : label.y);
  }
  return Math.min(MAX_HEIGHT, lowestY + LINE_HEIGHT + BOTTOM_PAD);
}
