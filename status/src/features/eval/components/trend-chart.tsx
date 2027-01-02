import type { JSX } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { type LinePoint, RATIO_RANGE, makeLinePath, makeLinePoints, makeTrend, spreadLabels } from "@/features/eval/utils/chart";
import { CRITERIA } from "@/features/eval/utils/compare";
import { CRITERION_LABELS, makeValueText } from "@/features/eval/utils/eval";
import { getFullTimeText } from "@/utils/time";
import styles from "./trend-chart.module.css";
import { type EvalPoint, MetricUnit, type Trend } from "@/features/eval/types";

const WIDTH: number = 520;
const HEIGHT: number = 200;
const PLOT_WIDTH: number = 400;
const INSET: number = 10;
const AXIS_LABEL_WIDTH: number = 36;
const LABEL_GAP: number = 18;
const GRID: number[] = [0, 0.5, 1];
const MAX_LABELED_POINTS: number = 5;

interface TrendLine {
  key: string;
  label: string;
  points: LinePoint[];
}

interface LineEnd {
  key: string;
  label: string;
  point: LinePoint;
}

export function TrendChart({ points }: { points: EvalPoint[] }): JSX.Element {
  if (points.length < 2) {
    return <EmptyState compact title="아직 기록이 하나뿐이에요." description="기본 브랜치 결과가 둘 이상 쌓이면 추이를 선으로 그려요." />;
  }
  const lines: TrendLine[] = makeTrendLines(points);
  const ends: LineEnd[] = lines.flatMap(getLineEnds);
  const endYs: number[] = ends.map((end: LineEnd): number => end.point.y);
  const labelYs: number[] = spreadLabels(endYs, LABEL_GAP);
  const columnWidth: number = (PLOT_WIDTH - INSET * 2) / (points.length - 1);
  return (
    <figure className={styles.figure}>
      <ul className={styles.legend} aria-hidden="true">
        {lines.map(
          (line: TrendLine): JSX.Element => (
            <li key={line.key} data-series={line.key}>
              <span className={styles.key} />
              {line.label}
            </li>
          ),
        )}
      </ul>
      <svg className={styles.chart} viewBox={`${-AXIS_LABEL_WIDTH} 0 ${WIDTH + AXIS_LABEL_WIDTH} ${HEIGHT + 24}`} role="img" aria-label="회차별 점수 추이. 아래 회차별 점수 표에 같은 값이 있어요">
        {GRID.map(
          (value: number): JSX.Element => (
            <GridLine key={value} value={value} />
          ),
        )}
        {lines.map(
          (line: TrendLine): JSX.Element => (
            <path key={line.key} className={styles.line} data-series={line.key} d={makeLinePath(line.points)} />
          ),
        )}
        {ends.map(
          (end: LineEnd, index: number): JSX.Element => (
            <LineEndLabel key={end.key} end={end} labelY={labelYs[index]} />
          ),
        )}
        {points.map(
          (point: EvalPoint, index: number): JSX.Element => (
            <TrendColumn key={`${point.sha}-${index}`} commit={point.sha.slice(0, 7)} title={makePointTitle(point, lines, index)} index={index} count={points.length} width={columnWidth} />
          ),
        )}
      </svg>
    </figure>
  );
}

function makeTrendLines(points: readonly EvalPoint[]): TrendLine[] {
  const overall: Trend = makeTrend(points, (point: EvalPoint): number => point.overall);
  const lines: TrendLine[] = [makeTrendLine("overall", "종합 점수", overall)];
  for (const criterion of CRITERIA) {
    const trend: Trend = makeTrend(points, (point: EvalPoint): number | undefined => point.criteria[criterion]);
    if (trend.values.length > 0) {
      lines.push(makeTrendLine(criterion, CRITERION_LABELS[criterion], trend));
    }
  }
  return lines;
}

function makeTrendLine(key: string, label: string, trend: Trend): TrendLine {
  return { key, label, points: makeLinePoints(trend, RATIO_RANGE, { width: PLOT_WIDTH, height: HEIGHT, inset: INSET }) };
}

function getLineEnds({ key, label, points }: TrendLine): LineEnd[] {
  const endPoints: LinePoint[] = points.filter((point: LinePoint): boolean => point.isLastColumn);
  return endPoints.map((point: LinePoint): LineEnd => ({ key, label, point }));
}

function GridLine({ value }: { value: number }): JSX.Element {
  const y: number = INSET + (1 - value) * (HEIGHT - INSET * 2);
  return (
    <g>
      <line className={styles.grid} x1={INSET} x2={PLOT_WIDTH - INSET} y1={y} y2={y} />
      <text className={styles.tick} x={-6} y={y} textAnchor="end" dominantBaseline="middle">{`${value * 100}%`}</text>
    </g>
  );
}

function LineEndLabel({ end, labelY }: { end: LineEnd; labelY: number }): JSX.Element {
  return (
    <g data-series={end.key}>
      <circle className={styles.dot} cx={end.point.x} cy={end.point.y} r={4} />
      <text className={styles.endLabel} x={PLOT_WIDTH + 4} y={labelY} dominantBaseline="middle">
        {end.label} <tspan className={styles.endValue}>{makeValueText(end.point.value, MetricUnit.PERCENT)}</tspan>
      </text>
    </g>
  );
}

interface TrendColumnProps {
  commit: string;
  title: string;
  index: number;
  count: number;
  width: number;
}

function TrendColumn({ commit, title, index, count, width }: TrendColumnProps): JSX.Element {
  const x: number = INSET + width * index;
  return (
    <>
      <g className={styles.column}>
        <rect className={styles.hit} x={x - width / 2} y={0} width={width} height={HEIGHT} />
        <line className={styles.crosshair} x1={x} x2={x} y1={INSET} y2={HEIGHT - INSET} />
        <title>{title}</title>
      </g>
      {hasCommitLabel(index, count) ? (
        <text className={styles.tick} x={x} y={HEIGHT + 16} textAnchor={getCommitLabelAnchor(index, count)}>
          {commit}
        </text>
      ) : (
        <></>
      )}
    </>
  );
}

function makePointTitle(point: EvalPoint, lines: readonly TrendLine[], index: number): string {
  const heading: string = `${point.sha.slice(0, 7)} · ${getFullTimeText(point.at)}`;
  const values: string[] = lines.map((line: TrendLine): string => `${line.label} ${makeValueText(getValueAt(line, index), MetricUnit.PERCENT)}`);
  return [heading, ...values].join("\n");
}

function getValueAt(line: TrendLine, index: number): number | undefined {
  return line.points.find((point: LinePoint): boolean => point.index === index)?.value;
}

function hasCommitLabel(index: number, count: number): boolean {
  return count <= MAX_LABELED_POINTS || index === 0 || index === count - 1;
}

function getCommitLabelAnchor(index: number, count: number): "start" | "middle" | "end" {
  if (index === 0) {
    return "start";
  }
  return index === count - 1 ? "end" : "middle";
}
