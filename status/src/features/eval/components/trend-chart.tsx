// 회차별 점수를 잇는 선 그래프. 종합 점수와 평가 항목마다 선이 하나다
import { EmptyState } from "@/components/ui/empty-state";
import {
  type Point,
  RATIO_RANGE,
  makeLinePath,
  makeLinePoints,
  spreadLabels,
} from "@/features/eval/utils/chart";
import { CRITERIA, getCriterionScore } from "@/features/eval/utils/compare";
import { CRITERION_LABELS, makeValueText } from "@/features/eval/utils/eval";
import { getFullTimeText } from "@/utils/time";
import styles from "./trend-chart.module.css";
import { type EvalPoint, MetricUnit } from "@/features/eval/types";

const WIDTH = 520;
const HEIGHT = 200;
// 선을 그리는 자리의 너비. 나머지 오른쪽에는 선의 이름을 적는다
const PLOT_WIDTH = 400;
const INSET = 10;
const AXIS_LABEL_WIDTH = 36;
const LABEL_GAP = 18;
// 0%, 50%, 100% 자리의 가로 눈금
const GRID = [0, 0.5, 1];
const MAX_LABELED_POINTS = 5;

interface TrendLine {
  key: string;
  label: string;
  values: (number | null)[];
  points: (Point | null)[];
  // 마지막 회차의 점. 값이 없으면 null
  end: Point | null;
}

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
  const lines = makeTrendLines(points);
  const labelYs = spreadLabels(
    lines.map((line) => line.end?.y ?? HEIGHT),
    LABEL_GAP,
  );
  // 회차마다의 가로 자리
  const gap = (PLOT_WIDTH - INSET * 2) / (points.length - 1);
  const xs = points.map((_point, index) => INSET + gap * index);
  // 마우스를 올리면 그 회차의 값을 보이는 자리의 너비
  const columnWidth = xs[1] - xs[0];
  return (
    <figure className={styles.figure}>
      <ul className={styles.legend} aria-hidden="true">
        {lines.map((line) => (
          <li key={line.key} data-series={line.key}>
            <span className={styles.key} />
            {line.label}
          </li>
        ))}
      </ul>
      <svg
        className={styles.chart}
        viewBox={`${-AXIS_LABEL_WIDTH} 0 ${WIDTH + AXIS_LABEL_WIDTH} ${HEIGHT + 24}`}
        role="img"
        aria-label="회차별 점수 추이. 아래 점수 추이 표에 같은 값이 있어요"
      >
        {GRID.map((value) => (
          <GridLine key={value} value={value} />
        ))}
        {lines.map((line) => (
          <path
            key={line.key}
            className={styles.line}
            data-series={line.key}
            d={makeLinePath(line.points)}
          />
        ))}
        {lines.map((line, index) => (
          <LineEnd key={line.key} line={line} labelY={labelYs[index]} />
        ))}
        {points.map((point, index) => {
          const x = xs[index];
          return (
            <g key={`${point.sha}-${index}`} className={styles.column}>
              <rect
                className={styles.hit}
                x={x - columnWidth / 2}
                y={0}
                width={columnWidth}
                height={HEIGHT}
              />
              <line className={styles.crosshair} x1={x} x2={x} y1={INSET} y2={HEIGHT - INSET} />
              <title>{makePointTitle(point, lines, index)}</title>
            </g>
          );
        })}
        {points.map(
          (point, index) =>
            hasCommitLabel(index, points.length) && (
              <text
                key={`${point.sha}-${index}-x`}
                className={styles.tick}
                x={xs[index]}
                y={HEIGHT + 16}
                textAnchor={getCommitLabelAnchor(index, points.length)}
              >
                {point.sha.slice(0, 7)}
              </text>
            ),
        )}
      </svg>
    </figure>
  );
}

function makeTrendLines(points: EvalPoint[]): TrendLine[] {
  const overallValues = points.map((point) => point.overall);
  const lines = [makeTrendLine("overall", "종합 점수", overallValues)];
  for (const criterion of CRITERIA) {
    const values = points.map((point) => getCriterionScore(point.criteria, criterion));
    if (values.some((value) => value !== null)) {
      lines.push(makeTrendLine(criterion, CRITERION_LABELS[criterion], values));
    }
  }
  return lines;
}

function makeTrendLine(key: string, label: string, values: (number | null)[]): TrendLine {
  const points = makeLinePoints(values, PLOT_WIDTH, HEIGHT, RATIO_RANGE, INSET);
  return { key, label, values, points, end: points[points.length - 1] };
}

function GridLine({ value }: { value: number }) {
  const y = INSET + (1 - value) * (HEIGHT - INSET * 2);
  return (
    <g>
      <line className={styles.grid} x1={INSET} x2={PLOT_WIDTH - INSET} y1={y} y2={y} />
      <text
        className={styles.tick}
        x={-6}
        y={y}
        textAnchor="end"
        dominantBaseline="middle"
      >{`${value * 100}%`}</text>
    </g>
  );
}

// 선 끝의 점과, 그 오른쪽의 이름과 마지막 값
function LineEnd({ line, labelY }: { line: TrendLine; labelY: number }) {
  if (line.end === null) {
    return null;
  }
  const lastValue = line.values[line.values.length - 1];
  return (
    <g data-series={line.key}>
      <circle className={styles.dot} cx={line.end.x} cy={line.end.y} r={4} />
      <text className={styles.endLabel} x={PLOT_WIDTH + 4} y={labelY} dominantBaseline="middle">
        {line.label}{" "}
        <tspan className={styles.endValue}>{makeValueText(lastValue, MetricUnit.PERCENT)}</tspan>
      </text>
    </g>
  );
}

// 마우스를 올리면 보이는 글. 첫 줄은 커밋과 시각, 다음 줄부터 선마다의 값이다
function makePointTitle(point: EvalPoint, lines: TrendLine[], index: number): string {
  const heading = `${point.sha.slice(0, 7)} · ${getFullTimeText(point.at)}`;
  const values = lines.map(
    (line) => `${line.label} ${makeValueText(line.values[index], MetricUnit.PERCENT)}`,
  );
  return [heading, ...values].join("\n");
}

// 회차가 많으면 글자가 겹쳐서 처음과 끝에만 커밋을 적는다
function hasCommitLabel(index: number, count: number): boolean {
  return count <= MAX_LABELED_POINTS || index === 0 || index === count - 1;
}

function getCommitLabelAnchor(index: number, count: number): "start" | "middle" | "end" {
  if (index === 0) {
    return "start";
  }
  return index === count - 1 ? "end" : "middle";
}
