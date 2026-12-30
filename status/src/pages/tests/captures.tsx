// 「E2E 테스트 › 캡처」 화면. 고른 PR 의 화면 테스트가 남긴 그림을 보여 준다
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { getRunUrl } from "@/config/dashboard";
import { TESTS_PATH } from "@/config/paths";
import { makeIssueFinder } from "@/features/logs/utils/base-issue";
import { NoTester } from "@/features/tests/components/no-tester";
import { PrPicker } from "@/features/tests/components/pr-picker";
import styles from "@/features/tests/components/tests.module.css";
import { usePickedPr } from "@/features/tests/hooks/use-picked-pr";
import { useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { TestRow } from "@/features/tests/types";
import { readVerdict, VERDICT_TEXT, VERDICT_TONE } from "@/features/tests/utils/tests";
import { boardOptions } from "@/lib/github/board";
import { testResultOptions } from "@/lib/github/tests";
import { CaptureList } from "@/pages/tests/capture-list";
import type { TestResult } from "@/types/shared";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

export function TestCapturesRoute() {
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

// 테스트한 PR 번호. 겹치지 않게, 큰 번호부터
function getTestedPrs(rows: TestRow[]): number[] {
  const prs = new Set<number>();
  for (const row of rows) {
    if (row.pr !== null) {
      prs.add(row.pr);
    }
  }
  return [...prs].sort((left, right) => right - left);
}

function Captures({ prs }: { prs: number[] }) {
  const { picked, missing, pick } = usePickedPr(prs);
  const boardQuery = useQuery(boardOptions());
  // 열린 PR 만 어느 이슈의 것인지 안다. 병합되거나 닫힌 PR 은 PR 번호만 보인다
  const findIssueOfPull = makeIssueFinder(boardQuery.data?.pullRequests ?? []);
  const options = prs.map((pr) => ({ pr, issue: findIssueOfPull(pr) }));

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

function PrCaptures({ pr }: { pr: number }) {
  const resultQuery = useQuery(testResultOptions(pr));
  // 결과 파일이 없는 PR 이면 null 이 온다
  const result = resultQuery.data ?? null;
  const hasNoCapture = result === null || result.captures.length === 0;

  if (resultQuery.isPending) {
    return <QueryLoading />;
  }
  return (
    <>
      {resultQuery.isError && <QueryErrorNotice error={resultQuery.error} />}
      {result !== null && <ResultHead result={result} />}
      {resultQuery.isSuccess && hasNoCapture && <NoCaptures title="이 PR 에는 볼 캡처가 없어요." />}
      {result !== null && <CaptureList pr={pr} result={result} />}
    </>
  );
}

function ResultHead({ result }: { result: TestResult }) {
  const verdict = readVerdict(result.verdict);
  return (
    <div className={styles.reportHead}>
      <StatusBadge tone={VERDICT_TONE[verdict]} label={VERDICT_TEXT[verdict]} />
      <span className={styles.muted}>
        마지막 테스트{" "}
        <time className="data-muted" dateTime={result.at} title={getFullTimeText(result.at)}>
          {getShortTimeText(result.at)}
        </time>
      </span>
      {result.captures.length > 0 && (
        <span className={styles.muted}>
          캡처 <span className="data-muted">{result.captures.length}장</span> · 누르면 크게 봐요
        </span>
      )}
      {result.run !== null && (
        <a href={getRunUrl(result.run)} target="_blank" rel="noopener noreferrer">
          GitHub 에서 보기(새 탭)
        </a>
      )}
    </div>
  );
}

function NoCaptures({ title }: { title: string }) {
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
