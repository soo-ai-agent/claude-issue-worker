import type { JSX } from "react";
import tableStyles from "@/components/ui/data-table.module.css";
import { NoValue } from "@/components/ui/no-value";
import { Section } from "@/components/ui/section";
import { REPOSITORY } from "@/config/dashboard";
import { EVAL_BRANCH } from "@/features/eval/api/eval";
import { TrendChart } from "@/features/eval/components/trend-chart";
import { CRITERIA, getCriterionScore } from "@/features/eval/utils/compare";
import { CRITERION_LABELS, makeChangeText, makePercentText } from "@/features/eval/utils/eval";
import { makeTrendPoints } from "@/features/eval/utils/history";
import { getResultPath } from "@/features/eval/utils/source";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./eval-board.module.css";
import type { Criterion } from "@/features/eval/types/criterion";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSource } from "@/features/eval/types/eval-source";
import type { EvalSummary } from "@/features/eval/types/eval-summary";

interface CompareTrendTabProps {
  skill: string;
  candidate: EvalSummary;
  candidateSource: EvalSource;
  baselineSource: EvalSource | null;
  history: EvalPoint[];
}

export function CompareTrendTab({ skill, candidate, candidateSource, baselineSource, history }: CompareTrendTabProps): JSX.Element {
  const sharedCondition: string | null = findSharedCondition(history);
  const hasOtherCondition: boolean = sharedCondition !== null && sharedCondition !== makeConditionText(candidate);

  const resultPaths: string[] = [getResultPath(skill, candidateSource)];
  if (baselineSource !== null) {
    resultPaths.push(getResultPath(skill, baselineSource));
  }
  resultPaths.push(`results/${skill}/history.json`, `results/${skill}/pr/`);

  return (
    <>
      <Section title="회차별 추이" description="커밋마다 매긴 점수예요. 「종합 점수」는 세 평가 항목을 묶은 점수예요.">
        <TrendChart points={makeTrendPoints(history, candidate)} />
      </Section>
      <Section title="회차별 점수 표" description={hasOtherCondition ? `조건: ${sharedCondition}` : undefined}>
        <HistoryTable history={history} hasConditionColumn={sharedCondition === null} />
      </Section>
      <details className={styles.sourceFold}>
        <summary>결과 파일 출처</summary>
        <ul className={styles.sources}>
          <li>
            <code>{EVAL_BRANCH}</code> 브랜치
          </li>
          {resultPaths.map(
            (path: string): JSX.Element => (
              <li key={path}>
                <code>{path}</code>
              </li>
            ),
          )}
        </ul>
      </details>
    </>
  );
}

function makeConditionText(point: EvalPoint): string {
  return `${point.model} · 채점 ${point.judgeModel} · ${point.runs}회`;
}

function findSharedCondition(history: readonly EvalPoint[]): string | null {
  const conditions: Set<string> = new Set(history.map(makeConditionText));
  return conditions.size === 1 ? [...conditions][0] : null;
}

interface HistoryTableProps {
  history: EvalPoint[];
  hasConditionColumn: boolean;
}

function HistoryTable({ history, hasConditionColumn }: HistoryTableProps): JSX.Element {
  const newestFirst: EvalPoint[] = history.toReversed();
  return (
    <div className={tableStyles.scroll}>
      <table className={tableStyles.table} aria-label="회차별 점수">
        <thead>
          <tr>
            <th scope="col">커밋</th>
            <th scope="col">때</th>
            {CRITERIA.map(
              (criterion: Criterion): JSX.Element => (
                <th key={criterion} scope="col" className={styles.num}>
                  {CRITERION_LABELS[criterion]}
                </th>
              ),
            )}
            <th scope="col" className={styles.num}>
              종합 점수
            </th>
            {hasConditionColumn ? <th scope="col">조건</th> : <></>}
            <th scope="col" className={styles.num}>
              비용
            </th>
          </tr>
        </thead>
        <tbody>
          {newestFirst.map(
            (point: EvalPoint, index: number): JSX.Element => (
              <HistoryRow key={point.sha} point={point} before={newestFirst[index + 1]} hasConditionColumn={hasConditionColumn} />
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}

interface HistoryRowProps {
  point: EvalPoint;
  before: EvalPoint | undefined;
  hasConditionColumn: boolean;
}

function HistoryRow({ point, before, hasConditionColumn }: HistoryRowProps): JSX.Element {
  return (
    <tr>
      <td>
        <a href={`https://github.com/${REPOSITORY}/commit/${point.sha}`}>
          <code>{point.sha.slice(0, 7)}</code>
        </a>
      </td>
      <td className={tableStyles.meta}>
        <time dateTime={point.at} title={getFullTimeText(point.at)}>
          {getShortTimeText(point.at)}
        </time>
      </td>
      {CRITERIA.map(
        (criterion: Criterion): JSX.Element => (
          <ScoreCell key={criterion} criterion={criterion} point={point} before={before} />
        ),
      )}
      <td className={styles.num}>
        <strong>{makePercentText(point.overall)}</strong>
      </td>
      {hasConditionColumn ? <td>{makeConditionText(point)}</td> : <></>}
      <td className={styles.num}>${point.costUsd.toFixed(2)}</td>
    </tr>
  );
}

interface ScoreCellProps {
  criterion: Criterion;
  point: EvalPoint;
  before: EvalPoint | undefined;
}

function ScoreCell({ criterion, point, before }: ScoreCellProps): JSX.Element {
  const now: number | null = getCriterionScore(point.criteria, criterion);
  const previous: number | null = before === undefined ? null : getCriterionScore(before.criteria, criterion);
  return (
    <td className={styles.num}>
      {now === null ? <NoValue /> : makePercentText(now)}
      <span className={styles.change} data-sign={getChangeSign(now, previous)}>
        {makeChangeText(now, previous)}
      </span>
    </td>
  );
}

function getChangeSign(now: number | null, before: number | null): number {
  if (now === null || before === null) {
    return 0;
  }
  const points: number = Math.round((now - before) * 100);
  return Math.sign(points);
}
