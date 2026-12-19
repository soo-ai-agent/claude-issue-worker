import type { UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { Link } from "react-router-dom";

import type { SettingsFile } from "@/api/settings";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { NoValue } from "@/components/ui/no-value";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { TESTS_PATH } from "@/config/dashboard";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import { NoTester } from "@/features/tests/components/no-tester";
import { RunningTest } from "@/features/tests/components/running-test";
import { type TestRows, useGetTestRows } from "@/features/tests/hooks/use-get-test-rows";
import { useStartTest } from "@/features/tests/hooks/use-start-test";
import { type TestRow, TestVerdict } from "@/features/tests/types/tests";
import { VERDICT_HINT, VERDICT_TEXT, VERDICT_TONE, verdictCounts } from "@/features/tests/utils/tests";
import { fullTimeText, shortTimeText } from "@/utils/time";
import table from "@styles/components/ui/data-table.module.css";
import styles from "@styles/app/routes/tests/tests.module.css";

const RECENT_COUNT: number = 5;

// 테스터가 돌려면 꼭 있어야 하는 설정과, E2E 캡처에 쓰는 설정
const SETTING_ROWS: readonly (readonly [string, string, boolean])[] = [
  ["CLAUDE_TEST_COMMAND", "검사 명령", true],
  ["CLAUDE_TEST_PATHS", "테스트 경로", true],
  ["CLAUDE_TEST_CAPTURE_DIR", "캡처 폴더", false],
];

function SettingsSummary({ values }: { readonly values: Readonly<Record<string, string>> }): JSX.Element {
  return (
    <dl className={styles.settings}>
      {SETTING_ROWS.map(([name, label, isRequired]: readonly [string, string, boolean]) => (
        <div key={name}>
          <dt>{label}</dt>
          <dd>
            {values[name]
              ? <code>{values[name]}</code>
              : <span className={isRequired ? styles.warn : styles.muted}>{isRequired ? "없어요 — 테스터가 멈춰요" : "없어요 — 캡처를 보관하지 않아요"}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function StartTestForm(): JSX.Element {
  const start = useStartTest();
  const [pr, setPr] = useState<string>("");
  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    start.mutate(Number(pr));
  }
  return (
    <form className={styles.startForm} onSubmit={submit}>
      <label>
        PR 번호
        <input type="number" min={1} required placeholder="예: 12" inputMode="numeric" value={pr} onChange={(event): void => setPr(event.target.value)} />
      </label>
      <button type="submit" data-variant="primary" disabled={start.isPending}>{start.isPending ? "띄우는 중" : "테스트 돌리기"}</button>
      {start.isSuccess ? <p role="status">띄웠어요. 몇 초 뒤 실행 기록에 나와요.</p> : null}
      {start.isError ? <QueryErrorNotice error={start.error} /> : null}
    </form>
  );
}

export function TestsOverviewRoute(): JSX.Element {
  const tests: TestRows = useGetTestRows();
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  if (tests.isPending) {
    return <QueryLoading />;
  }
  if (tests.loadError !== null) {
    return <QueryErrorNotice error={tests.loadError} />;
  }
  if (tests.rows === null) {
    return <NoTester />;
  }
  const rows: readonly TestRow[] = tests.rows;
  const now: number = Date.now();
  const counts: Record<TestVerdict, number> = verdictCounts(rows);
  const finished: number = Object.values(counts).reduce((sum: number, count: number) => sum + count, 0);
  const running: TestRow[] = rows.filter((row: TestRow) => row.run.status !== "completed");
  const recent: TestRow[] = rows.filter((row: TestRow) => row.run.status === "completed").slice(0, RECENT_COUNT);
  return (
    <div className={styles.page}>
      <RefetchFailure isRefetchError={tests.isRefetchError} />
      <Section
        title="판정 모음"
        description={`최근 ${rows.length}번의 테스트 실행 가운데 끝난 ${finished}번을 셌어요.`}
        card={false}
      >
        <div className={styles.stats}>
          {Object.values(TestVerdict).map((verdict: TestVerdict) => (
            <div key={verdict} className={styles.stat} data-tone={VERDICT_TONE[verdict]}>
              <span>{VERDICT_TEXT[verdict]}</span>
              <strong>{counts[verdict]}</strong>
              <small>{VERDICT_HINT[verdict]}</small>
            </div>
          ))}
          <div className={styles.stat}>
            <span>통과율</span>
            <strong>{finished === 0 ? <NoValue /> : `${Math.round((counts[TestVerdict.PASSED] / finished) * 100)}%`}</strong>
            <small>끝난 실행 가운데 통과한 비율</small>
          </div>
        </div>
      </Section>

      <Section title="지금 도는 테스트">
        {running.length === 0
          ? <EmptyState compact title="지금 도는 테스트가 없어요." description="아래 「PR 테스트하기」에서 바로 띄울 수 있어요." />
          : <ul className={styles.list}>{running.map((row: TestRow) => <RunningTest key={row.run.id} row={row} now={now} />)}</ul>}
      </Section>

      <Section
        title="최근 결과"
        description="끝난 테스트를 최근 것부터 보여 줘요."
        card={false}
        actions={<Link to={`${TESTS_PATH}/runs`}>실행 기록 전체 보기</Link>}
      >
        {recent.length === 0
          ? <EmptyState title="아직 끝난 테스트가 없어요." description="테스트가 끝나면 판정이 여기에 쌓여요." />
          : (
            <div className={table.scroll}>
              <table className={table.table} aria-label="최근 결과">
                <thead>
                  <tr>
                    <th scope="col">판정</th>
                    <th scope="col">PR</th>
                    <th scope="col">시작</th>
                    <th scope="col"><span className="sr-only">동작</span></th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((row: TestRow) => (
                    <tr key={row.run.id}>
                      <td><StatusBadge tone={VERDICT_TONE[row.verdict]} label={VERDICT_TEXT[row.verdict]} /></td>
                      <td>{row.pr === null ? <NoValue /> : <span className={table.title}>PR #{row.pr}</span>}</td>
                      <td className={table.meta}>
                        <time dateTime={row.run.run_started_at} title={fullTimeText(row.run.run_started_at)}>{shortTimeText(row.run.run_started_at)}</time>
                      </td>
                      <td>
                        <div className={table.actions}>
                          {row.pr === null || row.verdict === TestVerdict.NONE
                            ? null
                            : <Link to={`${TESTS_PATH}/reports?pr=${row.pr}`}>보고 보기</Link>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </Section>

      <div className={styles.pair}>
        <div>
          <Section
            title="설정"
            description="테스터가 쓰는 검사 명령과 경로예요."
            actions={<Link to={`${TESTS_PATH}/settings`}>설정 바꾸기</Link>}
          >
            {settingsQuery.isPending ? <QueryLoading /> : null}
            {settingsQuery.isSuccess ? <SettingsSummary values={settingsQuery.data.values} /> : null}
            {settingsQuery.isLoadingError ? <QueryErrorNotice error={settingsQuery.error} /> : null}
          </Section>
        </div>
        <div>
          <Section
            title="PR 테스트하기"
            description="테스터가 완료 기준으로 테스트를 쓰고 돌려요. 통과하면 리뷰어를, 실패하면 일꾼을 띄워요. Claude 사용량이 들어요."
          >
            <StartTestForm />
          </Section>
        </div>
      </div>
    </div>
  );
}
