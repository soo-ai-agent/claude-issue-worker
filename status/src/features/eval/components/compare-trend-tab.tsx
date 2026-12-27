// 「추이」 탭. 커밋마다 매긴 점수를 선 그래프와 표로 보인다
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
import type { Criterion, EvalPoint, EvalSource, EvalSummary } from "@/features/eval/types";

interface CompareTrendTabProps {
  skill: string;
  candidate: EvalSummary;
  candidateSource: EvalSource;
  baselineSource: EvalSource | null;
  history: EvalPoint[];
}

export function CompareTrendTab({
  skill,
  candidate,
  candidateSource,
  baselineSource,
  history,
}: CompareTrendTabProps) {
  // 모든 회차의 조건이 같으면 표에 조건 칸을 두지 않는다. 후보의 조건과 다를 때만 표 위에 적는다
  const sharedCondition = findSharedCondition(history);
  const hasOtherCondition =
    sharedCondition !== null && sharedCondition !== makeConditionText(candidate);

  const resultPaths = [getResultPath(skill, candidateSource)];
  if (baselineSource !== null) {
    resultPaths.push(getResultPath(skill, baselineSource));
  }
  resultPaths.push(`results/${skill}/history.json`, `results/${skill}/pr/`);

  return (
    <>
      <Section
        title="회차별 추이"
        description="커밋마다 매긴 점수예요. 「종합 점수」는 세 평가 항목을 묶은 점수예요."
      >
        <TrendChart points={makeTrendPoints(history, candidate)} />
      </Section>
      <Section
        title="회차별 점수 표"
        description={hasOtherCondition ? `조건: ${sharedCondition}` : undefined}
      >
        <HistoryTable history={history} hasConditionColumn={sharedCondition === null} />
      </Section>
      <details className={styles.sourceFold}>
        <summary>결과 파일 출처</summary>
        <ul className={styles.sources}>
          <li>
            <code>{EVAL_BRANCH}</code> 브랜치
          </li>
          {resultPaths.map((path) => (
            <li key={path}>
              <code>{path}</code>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}

function makeConditionText(point: EvalPoint): string {
  return `${point.model} · 채점 ${point.judgeModel} · ${point.runs}회`;
}

// 회차마다 조건이 다르거나 회차가 없으면 null
function findSharedCondition(history: EvalPoint[]): string | null {
  const conditions = new Set(history.map(makeConditionText));
  return conditions.size === 1 ? [...conditions][0] : null;
}

interface HistoryTableProps {
  history: EvalPoint[];
  hasConditionColumn: boolean;
}

function HistoryTable({ history, hasConditionColumn }: HistoryTableProps) {
  const newestFirst = history.toReversed();
  return (
    <div className={tableStyles.scroll}>
      <table className={tableStyles.table} aria-label="회차별 점수">
        <thead>
          <tr>
            <th>커밋</th>
            <th>때</th>
            {CRITERIA.map((criterion) => (
              <th key={criterion} className={styles.num}>
                {CRITERION_LABELS[criterion]}
              </th>
            ))}
            <th className={styles.num}>종합 점수</th>
            {hasConditionColumn && <th>조건</th>}
            <th className={styles.num}>비용</th>
          </tr>
        </thead>
        <tbody>
          {newestFirst.map((point, index) => (
            <HistoryRow
              key={point.sha}
              point={point}
              before={newestFirst[index + 1]}
              hasConditionColumn={hasConditionColumn}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface HistoryRowProps {
  point: EvalPoint;
  // 바로 앞 회차. 첫 회차에는 없다
  before: EvalPoint | undefined;
  hasConditionColumn: boolean;
}

function HistoryRow({ point, before, hasConditionColumn }: HistoryRowProps) {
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
      {CRITERIA.map((criterion) => (
        <ScoreCell key={criterion} criterion={criterion} point={point} before={before} />
      ))}
      <td className={styles.num}>
        <strong>{makePercentText(point.overall)}</strong>
      </td>
      {hasConditionColumn && <td>{makeConditionText(point)}</td>}
      <td className={styles.num}>${point.costUsd.toFixed(2)}</td>
    </tr>
  );
}

interface ScoreCellProps {
  criterion: Criterion;
  point: EvalPoint;
  before: EvalPoint | undefined;
}

function ScoreCell({ criterion, point, before }: ScoreCellProps) {
  const now = getCriterionScore(point.criteria, criterion);
  const previous = before === undefined ? null : getCriterionScore(before.criteria, criterion);
  return (
    <td className={styles.num}>
      {now === null ? <NoValue /> : makePercentText(now)}
      <span className={styles.change} data-sign={getChangeSign(now, previous)}>
        {makeChangeText(now, previous)}
      </span>
    </td>
  );
}

// 올랐으면 1, 내렸으면 -1, 그대로거나 견줄 값이 없으면 0. 색을 고르는 데 쓴다
function getChangeSign(now: number | null, before: number | null): number {
  if (now === null || before === null) {
    return 0;
  }
  const points = Math.round((now - before) * 100);
  return Math.sign(points);
}
