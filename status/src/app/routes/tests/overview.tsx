import type { UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { Link } from "react-router-dom";

import type { SettingsFile } from "@/api/settings";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { StatusBadge } from "@/components/ui/status-badge";
import { TESTS_PATH } from "@/config/dashboard";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import { NoTester } from "@/features/tests/components/no-tester";
import { RunningTest } from "@/features/tests/components/running-test";
import { type TestRows, useGetTestRows } from "@/features/tests/hooks/use-get-test-rows";
import { useStartTest } from "@/features/tests/hooks/use-start-test";
import { type TestRow, TestVerdict } from "@/features/tests/types/tests";
import { VERDICT_HINT, VERDICT_TEXT, VERDICT_TONE, verdictCounts } from "@/features/tests/utils/tests";
import { clockText, dayText } from "@/utils/time";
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
      <section className={styles.statsBlock} aria-labelledby="tests-stats-title">
        <h3 id="tests-stats-title" className="sr-only">판정 모음</h3>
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
            <strong>{finished === 0 ? "-" : `${Math.round((counts[TestVerdict.PASSED] / finished) * 100)}%`}</strong>
            <small>끝난 실행 가운데 통과한 비율</small>
          </div>
        </div>
        <p className={styles.muted}>최근 {rows.length}번의 테스트 실행 가운데 끝난 {finished}번을 셌어요.</p>
      </section>

      <section className={styles.panel}>
        <h3>지금 도는 테스트</h3>
        {running.length === 0
          ? <p className={styles.muted}>지금 도는 테스트가 없어요. 아래 「PR 테스트하기」에서 바로 띄울 수 있어요.</p>
          : <ul className={styles.list}>{running.map((row: TestRow) => <RunningTest key={row.run.id} row={row} now={now} />)}</ul>}
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHead}>
          <h3>최근 결과</h3>
          <Link className={styles.more} to={`${TESTS_PATH}/runs`}>실행 기록 전체 보기</Link>
        </div>
        {recent.length === 0
          ? <p className={styles.muted}>아직 끝난 테스트가 없어요.</p>
          : (
            <div className={table.scroll}>
              <table className={table.table}>
                <thead>
                  <tr>
                    <th scope="col">판정</th>
                    <th scope="col">PR</th>
                    <th scope="col">시작</th>
                    <th scope="col"><span className="sr-only">보고</span></th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((row: TestRow) => (
                    <tr key={row.run.id}>
                      <td><StatusBadge tone={VERDICT_TONE[row.verdict]} label={VERDICT_TEXT[row.verdict]} /></td>
                      <td className={table.primary}>{row.pr === null ? row.run.display_title : `PR #${row.pr}`}</td>
                      <td className={table.meta}>{dayText(row.run.run_started_at)} {clockText(row.run.run_started_at)}</td>
                      <td>
                        {row.pr === null || row.verdict === TestVerdict.NONE
                          ? null
                          : <Link to={`${TESTS_PATH}/reports?pr=${row.pr}`}>보고 보기</Link>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </section>

      <div className={styles.pair}>
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h3>설정</h3>
            <Link className={styles.more} to={`${TESTS_PATH}/settings`}>설정 바꾸기</Link>
          </div>
          {settingsQuery.isPending ? <QueryLoading /> : null}
          {settingsQuery.isSuccess ? <SettingsSummary values={settingsQuery.data.values} /> : null}
          {settingsQuery.isLoadingError ? <QueryErrorNotice error={settingsQuery.error} /> : null}
        </section>

        <section className={styles.panel}>
          <h3>PR 테스트하기</h3>
          <p className={styles.muted}>테스터가 완료 기준으로 테스트를 쓰고 돌려요. 통과하면 리뷰어를, 실패하면 일꾼을 띄워요. Claude 사용량이 들어요.</p>
          <StartTestForm />
        </section>
      </div>
    </div>
  );
}
