import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { NoValue } from "@/components/ui/no-value";
import { Section } from "@/components/ui/section";
import { TESTS_PATH } from "@/config/paths";
import { NoTester } from "@/features/tests/components/no-tester";
import { RunningTest } from "@/features/tests/components/running-test";
import { StartTestForm } from "@/features/tests/components/start-test-form";
import { TestsHeadline } from "@/features/tests/components/tests-headline";
import { type TestsOverviewView, useTestsOverview } from "@/features/tests/hooks/use-tests-overview";
import type { TestRow } from "@/features/tests/types/test-row";
import { TestVerdict } from "@/features/tests/types/test-verdict";
import { VERDICT_HINT, VERDICT_TEXT, VERDICT_TONE } from "@/features/tests/utils/tests";
import styles from "./tests.module.css";

/** E2E 테스트의 개요 탭입니다. 판정 모음, 지금 도는 테스트, PR 테스트하기를 보여 줘요. */
export function TestsOverview(): JSX.Element {
  const overview: TestsOverviewView = useTestsOverview();
  if (overview.status === "pending") {
    return <QueryLoading />;
  }
  if (overview.status === "error") {
    return <QueryErrorNotice error={overview.error} />;
  }
  if (overview.status === "absent") {
    return <NoTester />;
  }
  return (
    <div className={styles.page}>
      <RefetchFailure isRefetchError={overview.isRefetchError} />
      <TestsHeadline running={overview.summary.running[0] ?? null} last={overview.summary.lastFinished} />
      <Section
        title="판정 모음"
        description={<>최근 끝난 실행 <span className="data">{overview.summary.finished}</span>번</>}
        card={false}
        actions={<Link to={`${TESTS_PATH}/runs`}>실행 기록 보기</Link>}
      >
        <div className={styles.stats}>
          {Object.values(TestVerdict).map((verdict: TestVerdict): JSX.Element => (
            <div key={verdict} className={styles.stat} data-tone={VERDICT_TONE[verdict]}>
              <span>{VERDICT_TEXT[verdict]}</span>
              <strong>{overview.summary.counts[verdict]}</strong>
              <small>{VERDICT_HINT[verdict]}</small>
            </div>
          ))}
          <div className={styles.stat}>
            <span>통과율</span>
            <strong>{overview.summary.passPercent === null ? <NoValue /> : `${overview.summary.passPercent}%`}</strong>
            <small>판정이 난 실행 가운데 통과한 비율</small>
          </div>
        </div>
      </Section>

      <Section title="지금 도는 테스트">
        {overview.summary.running.length === 0
          ? <EmptyState compact title="지금 도는 테스트가 없어요." />
          : <ul className={styles.list}>{overview.summary.running.map((row: TestRow): JSX.Element => <RunningTest key={row.run.id} row={row} now={overview.now} />)}</ul>}
      </Section>

      <Section
        title="PR 테스트하기"
        description="통과하면 리뷰어를, 실패하면 일꾼을 띄워요. Claude 사용량이 들어요."
        actions={<Link to={`${TESTS_PATH}/settings`}>설정 보기</Link>}
      >
        <StartTestForm />
      </Section>
    </div>
  );
}
