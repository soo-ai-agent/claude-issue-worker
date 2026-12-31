import type { JSX } from "react";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { getRunUrl } from "@/config/dashboard";
import { TESTS_PATH } from "@/config/paths";
import { makeIssueFinder } from "@/features/logs/utils/base-issue";
import { CaptureList } from "@/features/tests/components/capture-list";
import { NoTester } from "@/features/tests/components/no-tester";
import { PrPicker } from "@/features/tests/components/pr-picker";
import styles from "@/features/tests/components/tests.module.css";
import { usePickedPr, type PickedPr } from "@/features/tests/hooks/use-picked-pr";
import { useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { TestRow } from "@/features/tests/types/test-row";
import type { TestVerdict } from "@/features/tests/types/test-verdict";
import { readVerdict, VERDICT_TEXT, VERDICT_TONE } from "@/features/tests/utils/tests";
import { boardOptions } from "@/lib/github/board";
import { testResultOptions } from "@/lib/github/tests";
import type { Board } from "@/types/board";
import type { TestResult } from "@/types/test-result";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

export function TestCapturesRoute(): JSX.Element {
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
  return <Captures prs={getTestedPrs(tests.rows)} />;
}

function getTestedPrs(rows: readonly TestRow[]): number[] {
  const prs: Set<number> = new Set<number>();
  for (const row of rows) {
    if (row.pr !== null) {
      prs.add(row.pr);
    }
  }
  return [...prs].sort((left: number, right: number): number => right - left);
}

function Captures({ prs }: { prs: number[] }): JSX.Element {
  const { picked, missing, pick }: PickedPr = usePickedPr(prs);
  const boardQuery: UseQueryResult<Board, Error> = useQuery(boardOptions());
  const findIssueOfPull: IssueOfPull = makeIssueFinder(boardQuery.data?.pullRequests ?? []);
  const options = prs.map((pr: number) => ({ pr, issue: findIssueOfPull(pr) }));

  if (missing !== null) {
    return (
      <div className={styles.page}>
        <PrPicker options={options} picked={null} onPick={pick} />
        <EmptyState
          title={`PR #${missing} 의 캡처가 아직 없어요.`}
          description="최근에 테스트한 PR 의 캡처만 여기에 나와요. 다른 PR 은 위에서 골라 주세요."
          action={
            <Link className="button" to={TESTS_PATH}>
              PR 테스트하러 가기
            </Link>
          }
        />
      </div>
    );
  }
  if (picked === null) {
    return (
      <div className={styles.page}>
        <NoCaptures title="아직 테스트한 PR 이 없어 볼 캡처가 없어요." />
      </div>
    );
  }
  return (
    <div className={styles.page}>
      <PrPicker options={options} picked={picked} onPick={pick} />
      <PrCaptures pr={picked} />
    </div>
  );
}

function PrCaptures({ pr }: { pr: number }): JSX.Element {
  const resultQuery: UseQueryResult<TestResult | null, Error> = useQuery(testResultOptions(pr));
  const result: TestResult | null = resultQuery.data ?? null;
  const hasNoCapture: boolean = result === null || result.captures.length === 0;

  if (resultQuery.isPending) {
    return <QueryLoading />;
  }
  if (resultQuery.isLoadingError) {
    return <QueryErrorNotice error={resultQuery.error} />;
  }
  return (
    <>
      <RefetchFailure isRefetchError={resultQuery.isRefetchError} />
      {result !== null ? <ResultHead result={result} /> : <></>}
      {hasNoCapture ? <NoCaptures title="이 PR 에는 볼 캡처가 없어요." /> : <></>}
      {result !== null ? <CaptureList pr={pr} result={result} /> : <></>}
    </>
  );
}

function ResultHead({ result }: { result: TestResult }): JSX.Element {
  const verdict: TestVerdict = readVerdict(result.verdict);
  return (
    <div className={styles.reportHead}>
      <StatusBadge tone={VERDICT_TONE[verdict]} label={VERDICT_TEXT[verdict]} />
      <span className={styles.muted}>
        마지막 테스트{" "}
        <time className="data-muted" dateTime={result.at} title={getFullTimeText(result.at)}>
          {getShortTimeText(result.at)}
        </time>
      </span>
      {result.captures.length > 0 ? (
        <span className={styles.muted}>
          캡처 <span className="data-muted">{result.captures.length}장</span> · 누르면 크게 봐요
        </span>
      ) : (
        <></>
      )}
      {result.run !== null ? (
        <a href={getRunUrl(result.run)} target="_blank" rel="noopener noreferrer">
          GitHub 에서 보기(새 탭)
        </a>
      ) : (
        <></>
      )}
    </div>
  );
}

function NoCaptures({ title }: { title: string }): JSX.Element {
  return (
    <EmptyState
      title={title}
      description="화면 테스트가 캡처 폴더에 남긴 그림이 여기에 나와요."
      action={
        <Link className="button" to={`${TESTS_PATH}/settings`}>
          캡처 폴더 정하기
        </Link>
      }
    />
  );
}
