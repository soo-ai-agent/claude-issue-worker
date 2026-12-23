import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { type JSX, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { fetchCapture, testQueryKeys } from "@/api/tests";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { REPOSITORY, TESTS_PATH } from "@/config/dashboard";
import { NoTester } from "@/features/tests/components/no-tester";
import { PrPicker } from "@/features/tests/components/pr-picker";
import { useGetTestFile } from "@/features/tests/hooks/use-get-test-file";
import { useGetTestResult } from "@/features/tests/hooks/use-get-test-result";
import { type TestRows, useGetTestRows } from "@/features/tests/hooks/use-get-test-rows";
import { usePickedPr } from "@/features/tests/hooks/use-picked-pr";
import type { TestResult, TestVerdict } from "@/features/tests/types/tests";
import { type TestStep, VERDICT_TEXT, VERDICT_TONE, captureTitle, stepOfCapture, testStepsOf, verdictOfWord } from "@/features/tests/utils/tests";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/app/routes/tests/tests.module.css";

// 저장소가 비공개일 수 있어 그림도 토큰으로 받아 그린다
function CaptureImage({ pr, at, name, step }: { readonly pr: number; readonly at: string; readonly name: string; readonly step: TestStep | null }): JSX.Element {
  const blobQuery: UseQueryResult<Blob, Error> = useQuery({
    queryKey: testQueryKeys.capture(pr, at, name),
    queryFn: () => fetchCapture(pr, name),
    staleTime: Infinity,
  });
  const [url, setUrl] = useState<string | null>(null);
  const title: string | null = captureTitle(name);
  useEffect(() => {
    if (blobQuery.data === undefined) {
      return;
    }
    const objectUrl: string = URL.createObjectURL(blobQuery.data);
    setUrl(objectUrl);
    return (): void => URL.revokeObjectURL(objectUrl);
  }, [blobQuery.data]);
  return (
    <figure className={styles.capture}>
      {url === null
        ? <div className={styles.captureEmpty}>{blobQuery.isError ? "그림을 읽지 못했어요." : "불러오는 중"}</div>
        : <a href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt={`${title ?? name} 화면 캡처`} loading="lazy" /></a>}
      <figcaption>
        {/* 보고에서 찾은 테스트 이름이 가장 읽기 쉽다. 못 찾으면 폴더 이름을 풀어 쓴다 */}
        {step === null && title === null ? null : <span className={styles.captureTitle}>{step?.name ?? title}</span>}
        {step === null ? null : <span className={styles.captureSteps}><span className={styles.captureLabel}>하는 일</span> {step.steps}</span>}
        <span>{name}</span>
      </figcaption>
    </figure>
  );
}

function CaptureGuide({ hasPr }: { readonly hasPr: boolean }): JSX.Element {
  return (
    <>
      <EmptyState
        title={hasPr ? "이 PR 에는 볼 캡처가 없어요." : "아직 테스트한 PR 이 없어 볼 캡처가 없어요."}
        description="테스터는 테스트가 끝날 때마다 캡처 폴더의 그림을 기록 브랜치에 올려요."
        action={<Link className="button" to={`${TESTS_PATH}/settings`}>캡처 폴더 정하기</Link>}
      />
      <Section title="캡처를 남기려면">
        <ol className={styles.steps}>
          <li>설정 탭에서 <strong>캡처 폴더</strong>를 적어요. 예: <code>test-results</code></li>
          <li>검사 명령이 그 폴더에 그림을 남기게 해요. 예: Playwright 의 <code>screenshot: "on"</code> 이나 <code>page.screenshot({"{ path: \"test-results/home.png\" }"})</code></li>
          <li>그다음 테스트부터 여기에 나와요. png, jpg, gif, webp 만, 한 장 2MB, 40장까지예요.</li>
        </ol>
      </Section>
    </>
  );
}

export function TestCapturesRoute(): JSX.Element {
  const tests: TestRows = useGetTestRows();
  const prs: number[] = [...new Set((tests.rows ?? []).map((row) => row.pr).filter((pr): pr is number => pr !== null))]
    .toSorted((a: number, b: number) => b - a);
  const [picked, pick] = usePickedPr(prs);
  const resultQuery: UseQueryResult<TestResult | null, Error> = useGetTestResult(picked);
  // 테스트가 무엇을 하는지는 테스터 보고의 「쓴 테스트」 표에 있다
  const reportQuery: UseQueryResult<string | null, Error> = useGetTestFile(resultQuery.data ? picked : null, resultQuery.data?.at ?? "", "report.md");
  if (tests.isPending) {
    return <QueryLoading />;
  }
  if (tests.loadError !== null) {
    return <QueryErrorNotice error={tests.loadError} />;
  }
  if (tests.rows === null) {
    return <NoTester />;
  }
  if (picked === null) {
    return <div className={styles.page}><CaptureGuide hasPr={false} /></div>;
  }
  const result: TestResult | null | undefined = resultQuery.data;
  const steps: TestStep[] = testStepsOf(reportQuery.data ?? "");
  const verdict: TestVerdict | null = result ? verdictOfWord(result.verdict) : null;
  return (
    <div className={styles.page}>
      <PrPicker prs={prs} picked={picked} onPick={pick} />
      {resultQuery.isPending ? <QueryLoading /> : null}
      {resultQuery.isError ? <QueryErrorNotice error={resultQuery.error} /> : null}
      {result && verdict !== null
        ? (
          <div className={styles.reportHead}>
            <StatusBadge tone={VERDICT_TONE[verdict]} label={VERDICT_TEXT[verdict]} />
            <span className={styles.muted}>
              마지막 테스트 <time className="data-muted" dateTime={result.at} title={fullTimeText(result.at)}>{shortTimeText(result.at)}</time>
            </span>
            {result.captures.length > 0 ? <span className={styles.muted}>캡처 <span className="data-muted">{result.captures.length}장</span> · 그림을 누르면 새 탭에서 크게 봐요</span> : null}
            {result.run === null
              ? null
              : <a href={`https://github.com/${REPOSITORY}/actions/runs/${result.run}`} target="_blank" rel="noopener noreferrer">실행 보기(새 탭)</a>}
          </div>
        )
        : null}
      {resultQuery.isSuccess && (!result || result.captures.length === 0)
        ? <CaptureGuide hasPr />
        : null}
      {result && result.captures.length > 0
        ? (
          <div className={styles.captures}>
            {result.captures.map((name: string) => (
              <CaptureImage key={name} pr={picked} at={result.at} name={name} step={stepOfCapture(name, steps)} />
            ))}
          </div>
        )
        : null}
    </div>
  );
}
