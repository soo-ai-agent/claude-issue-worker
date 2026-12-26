import type { JSX } from "react";

import { Section } from "@/components/ui/section";
import { HistoryTable } from "@/features/eval/components/history-table";
import { TrendChart } from "@/features/eval/components/trend-chart";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import { EVAL_BRANCH } from "@/features/eval/utils/workflow";
import styles from "./eval-board.module.css";

interface CompareTrendTabProps {
  readonly points: readonly EvalPoint[];
  readonly history: readonly EvalPoint[];
  // 회차 표 위에 적을 조건. 적지 않으려면 null
  readonly condition: string | null;
  readonly sources: readonly string[];
}

/** 「추이」 탭입니다. 회차마다의 점수를 선과 표로 보고, 읽은 결과 파일을 알려요. */
export function CompareTrendTab({ points, history, condition, sources }: CompareTrendTabProps): JSX.Element {
  return (
    <>
      <Section title="회차별 추이" description="커밋마다 매긴 점수예요. 「종합 점수」는 세 평가 항목을 묶은 점수예요.">
        <TrendChart points={points} />
      </Section>
      <Section title="회차별 점수 표" description={condition === null ? undefined : `조건: ${condition}`}>
        <HistoryTable history={history} />
      </Section>
      <details className={styles.sourceFold}>
        <summary>결과 파일 출처</summary>
        <ul className={styles.sources}>
          <li><code>{EVAL_BRANCH}</code> 브랜치</li>
          {sources.map((path: string): JSX.Element => <li key={path}><code>{path}</code></li>)}
        </ul>
      </details>
    </>
  );
}
