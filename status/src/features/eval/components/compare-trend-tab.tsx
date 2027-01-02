import type { JSX } from "react";
import tableStyles from "@/components/ui/data-table.module.css";
import { NoValue } from "@/components/ui/no-value";
import { Section } from "@/components/ui/section";
import { REPOSITORY } from "@/config/dashboard";
import { EVAL_BRANCH } from "@/features/eval/api/eval";
import { TrendChart } from "@/features/eval/components/trend-chart";
import { CRITERIA } from "@/features/eval/utils/compare";
import { CRITERION_LABELS, makePercentText, makePointDelta, makeValueText } from "@/features/eval/utils/eval";
import { makeTrendPoints } from "@/features/eval/utils/history";
import { getResultPath } from "@/features/eval/utils/source";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./eval-board.module.css";
import { MetricUnit } from "@/features/eval/types";
import type { Criterion, CriterionScores, Delta, EvalPoint, EvalSource, EvalSummary, ScorePair } from "@/features/eval/types";

interface CompareTrendTabProps {
  skill: string;
  candidate: EvalSummary;
  sources: EvalSource[];
  history: EvalPoint[];
}

export function CompareTrendTab({ skill, candidate, sources, history }: CompareTrendTabProps): JSX.Element {
  const conditions: string[] = [...new Set(history.map(makeConditionText))];
  const isConditionShared: boolean = conditions.length === 1;
  const hasOtherCondition: boolean = isConditionShared && conditions[0] !== makeConditionText(candidate);

  const sourcePaths: string[] = sources.map((source: EvalSource): string => getResultPath(skill, source));
  const resultPaths: string[] = [...sourcePaths, `results/${skill}/history.json`, `results/${skill}/pr/`];

  return (
    <>
      <Section title="회차별 추이" description="커밋마다 매긴 점수예요. 「종합 점수」는 세 평가 항목을 묶은 점수예요.">
        <TrendChart points={makeTrendPoints(history, candidate)} />
      </Section>
      <Section title="회차별 점수 표" description={hasOtherCondition ? `조건: ${conditions[0]}` : undefined}>
        <HistoryTable history={history} hasConditionColumn={!isConditionShared} />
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
              <HistoryRow key={point.sha} point={point} previousScores={newestFirst.at(index + 1)?.criteria ?? {}} hasConditionColumn={hasConditionColumn} />
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}

interface HistoryRowProps {
  point: EvalPoint;
  previousScores: CriterionScores;
  hasConditionColumn: boolean;
}

function HistoryRow({ point, previousScores, hasConditionColumn }: HistoryRowProps): JSX.Element {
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
          <ScoreCell key={criterion} candidate={point.criteria[criterion]} baseline={previousScores[criterion]} />
        ),
      )}
      <td className={styles.num}>
        <strong>{makePercentText(point.overall)}</strong>
      </td>
      {hasConditionColumn ? <td>{makeConditionText(point)}</td> : <></>}
      <td className={styles.num}>{makeValueText(point.metrics.costUsd, MetricUnit.USD)}</td>
    </tr>
  );
}

function ScoreCell({ candidate, baseline }: ScorePair): JSX.Element {
  const delta: Delta = makePointDelta({ candidate, baseline });
  return (
    <td className={styles.num}>
      {candidate === undefined ? <NoValue /> : makePercentText(candidate)}
      <span className={styles.change} data-sign={delta.sign}>
        {delta.text}
      </span>
    </td>
  );
}
