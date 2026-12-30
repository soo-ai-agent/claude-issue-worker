// 「E2E 테스트 › 개요」 화면. 마지막 테스트의 결과, 판정마다의 수, 지금 도는 테스트를 보여 주고 새로 돌린다
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NoValue } from "@/components/ui/no-value";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { getRunUrl, REPOSITORY } from "@/config/dashboard";
import { getIssuePath, TESTS_PATH } from "@/config/paths";
import { makeIssueFinder } from "@/features/logs/utils/base-issue";
import { NoTester } from "@/features/tests/components/no-tester";
import styles from "@/features/tests/components/tests.module.css";
import { useTestRows } from "@/features/tests/hooks/use-test-rows";
import { type TestRow, TestVerdict } from "@/features/tests/types";
import {
  countVerdicts,
  getRunName,
  makeDurationText,
  makeVerdictNote,
  VERDICT_HINT,
  VERDICT_TEXT,
  VERDICT_TONE,
} from "@/features/tests/utils/tests";
import { boardOptions } from "@/lib/github/board";
import { jobUrlOptions } from "@/lib/github/issue";
import { startTest, testRunsOptions } from "@/lib/github/tests";
import { getRunStatus } from "@/utils/run-status";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

export function TestsOverviewRoute() {
  const tests = useTestRows();
  if (tests.status === "pending") {
    return <QueryLoading />;
  }
  if (tests.status === "error") {
    return <QueryErrorNotice error={tests.error} />;
  }
  if (tests.status === "absent") {
    return <NoTester />;
  }
  // rows 는 최근 실행부터 들어 있다
  const runningRows = tests.rows.filter((row) => row.run.status !== "completed");
  const finishedRows = tests.rows.filter((row) => row.run.status === "completed");
  const now = Date.now();

  return (
    <div className={styles.page}>
      <RefetchFailure isRefetchError={tests.isRefetchError} />
      <Headline running={runningRows[0]} lastFinished={finishedRows[0]} />
      <VerdictCounts finishedRows={finishedRows} />

      <Section title="지금 도는 테스트">
        {runningRows.length === 0 ? (
          <EmptyState compact title="지금 도는 테스트가 없어요." />
        ) : (
          <ul className={styles.list}>
            {runningRows.map((row) => (
              <RunningTest key={row.run.id} row={row} now={now} />
            ))}
          </ul>
        )}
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

interface HeadlineProps {
  running: TestRow | undefined;
  lastFinished: TestRow | undefined;
}

// 맨 위의 한 줄. 도는 테스트가 있으면 그것을, 없으면 마지막 테스트의 결과를 알린다
function Headline({ running, lastFinished }: HeadlineProps) {
  if (running !== undefined) {
    return (
      <p className={styles.headline}>
        지금 <span className="data">{getRunName(running)}</span> 을 테스트하는 중이에요.
      </p>
    );
  }
  if (lastFinished === undefined) {
    return (
      <p className={styles.headline}>
        아직 끝난 테스트가 없어요. 아래에서 첫 테스트를 돌려 보세요.
      </p>
    );
  }
  const { run, pr, verdict } = lastFinished;
  const hasReport = pr !== null && verdict !== TestVerdict.NONE;
  return (
    <p className={styles.headline}>
      마지막 테스트 <span className="data">{getRunName(lastFinished)}</span>
      <StatusBadge tone={VERDICT_TONE[verdict]} label={VERDICT_TEXT[verdict]} />
      <time
        className="data-muted"
        dateTime={run.run_started_at}
        title={getFullTimeText(run.run_started_at)}
      >
        {getShortTimeText(run.run_started_at)}
      </time>
      <span>— {makeVerdictNote(lastFinished)}.</span>
      {hasReport ? (
        <Link to={`${TESTS_PATH}/reports?pr=${pr}`}>보고 보기</Link>
      ) : (
        <a href={run.html_url} target="_blank" rel="noopener noreferrer">
          GitHub 에서 보기(새 탭)
        </a>
      )}
    </p>
  );
}

function VerdictCounts({ finishedRows }: { finishedRows: TestRow[] }) {
  const counts = countVerdicts(finishedRows);
  // 판정이 없는 실행은 통과율에 넣지 않는다
  const judgedCount = finishedRows.length - counts[TestVerdict.NONE];
  const passPercent = Math.round((counts[TestVerdict.PASSED] / judgedCount) * 100);

  return (
    <Section
      title="판정 모음"
      description={
        <>
          최근 끝난 실행 <span className="data">{finishedRows.length}</span>번
        </>
      }
      card={false}
      actions={<Link to={`${TESTS_PATH}/runs`}>실행 기록 보기</Link>}
    >
      <div className={styles.stats}>
        {Object.values(TestVerdict).map((verdict) => (
          <div key={verdict} className={styles.stat} data-tone={VERDICT_TONE[verdict]}>
            <span>{VERDICT_TEXT[verdict]}</span>
            <strong>{counts[verdict]}</strong>
            <small>{VERDICT_HINT[verdict]}</small>
          </div>
        ))}
        <div className={styles.stat}>
          <span>통과율</span>
          <strong>{judgedCount === 0 ? <NoValue /> : `${passPercent}%`}</strong>
          <small>판정이 난 실행 가운데 통과한 비율</small>
        </div>
      </div>
    </Section>
  );
}

function RunningTest({ row, now }: { row: TestRow; now: number }) {
  const { run, pr } = row;
  const status = getRunStatus(run);
  const isStarted = run.status === "in_progress";
  const jobUrlQuery = useQuery(jobUrlOptions(isStarted ? run.id : null));
  const boardQuery = useQuery(boardOptions());
  const findIssueOfPull = makeIssueFinder(boardQuery.data?.pullRequests ?? []);
  const issue = pr === null ? null : findIssueOfPull(pr);
  // 시작하지 않은 실행에는 아직 작업이 없어 실행 화면을 연다
  const logUrl = isStarted ? (jobUrlQuery.data ?? getRunUrl(run.id)) : run.html_url;

  return (
    <li className={styles.runningLine}>
      <StatusBadge tone={status.tone} label={status.label} />
      {pr === null ? (
        <span className="data">{run.display_title}</span>
      ) : (
        <a
          href={`https://github.com/${REPOSITORY}/pull/${pr}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          PR #{pr}
        </a>
      )}
      {issue !== null && <Link to={getIssuePath(issue, "test")}>이슈 #{issue}</Link>}
      <span className={styles.muted}>
        <span className="data-muted">{makeDurationText(run, now)}</span>째
      </span>
      <a href={logUrl} target="_blank" rel="noopener noreferrer">
        GitHub 에서 실시간 로그 보기(새 탭)
      </a>
    </li>
  );
}

function StartTestForm() {
  const queryClient = useQueryClient();
  const [pr, setPr] = useState("");
  const start = useMutation({
    mutationFn: startTest,
    onSettled: () => queryClient.invalidateQueries({ queryKey: testRunsOptions().queryKey }),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    start.mutate(Number(pr));
  }

  return (
    <form className={styles.startForm} onSubmit={submit}>
      <label>
        PR 번호
        <input
          type="number"
          min={1}
          required
          placeholder="예: 12"
          inputMode="numeric"
          value={pr}
          onChange={(event) => setPr(event.target.value)}
        />
      </label>
      <Button type="submit" data-variant="primary" disabled={start.isPending}>
        {start.isPending ? "띄우는 중" : "테스트 돌리기"}
      </Button>
      {start.isSuccess && <p role="status">띄웠어요. 몇 초 뒤 실행 기록에 나와요.</p>}
      {start.isError && <QueryErrorNotice error={start.error} />}
    </form>
  );
}
