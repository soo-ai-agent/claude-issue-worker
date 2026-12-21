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
import styles from "@styles/app/routes/tests/tests.module.css";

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

/** 화면 맨 위의 한 줄 판정. 도는 테스트가 있으면 그것을, 없으면 마지막으로 끝난 테스트를 알려 줘요 */
function Headline({ rows }: { readonly rows: readonly TestRow[] }): JSX.Element {
  const running: TestRow | undefined = rows.find((row: TestRow) => row.run.status !== "completed");
  const last: TestRow | undefined = rows.find((row: TestRow) => row.run.status === "completed");
  const nameOf = (row: TestRow): JSX.Element => <span className="data">{row.pr === null ? row.run.display_title : `PR #${row.pr}`}</span>;
  if (running !== undefined) {
    return <p className={styles.headline}>지금 {nameOf(running)} 을 테스트하는 중이에요. 아래 「지금 도는 테스트」에서 로그를 볼 수 있어요.</p>;
  }
  if (last === undefined) {
    return <p className={styles.headline}>아직 끝난 테스트가 없어요. 아래 「PR 테스트하기」에 PR 번호를 넣어 첫 테스트를 돌려 보세요.</p>;
  }
  return (
    <p className={styles.headline}>
      마지막 테스트 {nameOf(last)}
      <StatusBadge tone={VERDICT_TONE[last.verdict]} label={VERDICT_TEXT[last.verdict]} />
      <time className="data-muted" dateTime={last.run.run_started_at} title={fullTimeText(last.run.run_started_at)}>{shortTimeText(last.run.run_started_at)}</time>
      <span>— {VERDICT_HINT[last.verdict]}.</span>
      {last.pr !== null && last.verdict !== TestVerdict.NONE
        ? <Link to={`${TESTS_PATH}/reports?pr=${last.pr}`}>보고 보기</Link>
        : <a href={last.run.html_url} target="_blank" rel="noopener noreferrer">로그 보기(새 탭)</a>}
    </p>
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
  // 판정 없음은 결과를 모르는 실행이라 통과율에서 뺀다
  const judged: number = finished - counts[TestVerdict.NONE];
  const running: TestRow[] = rows.filter((row: TestRow) => row.run.status !== "completed");
  return (
    <div className={styles.page}>
      <RefetchFailure isRefetchError={tests.isRefetchError} />
      <Headline rows={rows} />
      <Section
        title="판정 모음"
        description={<>최근 <span className="data">{rows.length}</span>번의 테스트 실행 가운데 끝난 <span className="data">{finished}</span>번을 셌어요.</>}
        card={false}
        actions={<Link to={`${TESTS_PATH}/runs`}>실행 기록 전체 보기</Link>}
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
            <strong>{judged === 0 ? <NoValue /> : `${Math.round((counts[TestVerdict.PASSED] / judged) * 100)}%`}</strong>
            <small>판정이 난 실행 가운데 통과한 비율</small>
          </div>
        </div>
      </Section>

      <Section title="지금 도는 테스트">
        {running.length === 0
          ? <EmptyState compact title="지금 도는 테스트가 없어요." description="아래 「PR 테스트하기」에서 바로 띄울 수 있어요." />
          : <ul className={styles.list}>{running.map((row: TestRow) => <RunningTest key={row.run.id} row={row} now={now} />)}</ul>}
      </Section>

      <div className={styles.pair}>
        <div>
          <Section
            title="설정"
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
            description="통과하면 리뷰어를, 실패하면 일꾼을 띄워요. Claude 사용량이 들어요."
          >
            <StartTestForm />
          </Section>
        </div>
      </div>
    </div>
  );
}
