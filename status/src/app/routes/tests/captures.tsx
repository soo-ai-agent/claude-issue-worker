import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { type JSX, useEffect, useState } from "react";

import { fetchCapture, testQueryKeys } from "@/api/tests";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { StatusBadge } from "@/components/ui/status-badge";
import { REPOSITORY } from "@/config/dashboard";
import { NoTester } from "@/features/tests/components/no-tester";
import { PrPicker, usePickedPr } from "@/features/tests/components/pr-picker";
import { useGetTestResult } from "@/features/tests/hooks/use-get-test-result";
import { type TestRows, useGetTestRows } from "@/features/tests/hooks/use-get-test-rows";
import type { TestResult } from "@/features/tests/types/tests";
import { VERDICT_TEXT, VERDICT_TONE, verdictOfWord } from "@/features/tests/utils/tests";
import { clockText, dayText } from "@/utils/time";
import styles from "@styles/app/routes/tests/tests.module.css";

// 저장소가 비공개일 수 있어 그림도 토큰으로 받아 그린다
function CaptureImage({ pr, at, name }: { readonly pr: number; readonly at: string; readonly name: string }): JSX.Element {
  const blobQuery: UseQueryResult<Blob, Error> = useQuery({
    queryKey: testQueryKeys.capture(pr, at, name),
    queryFn: () => fetchCapture(pr, name),
    staleTime: Infinity,
  });
  const [url, setUrl] = useState<string | null>(null);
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
        : <a href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt={`${name} 화면 캡처`} loading="lazy" /></a>}
      <figcaption>{name}</figcaption>
    </figure>
  );
}

function CaptureGuide({ hasPr }: { readonly hasPr: boolean }): JSX.Element {
  return (
    <div className={styles.notice}>
      <p className={styles.noticeTitle}>{hasPr ? "이 PR 에는 아직 볼 캡처가 없어요." : "아직 테스트한 PR 이 없어 볼 캡처가 없어요."}</p>
      <p>테스터는 테스트가 끝날 때마다 캡처 폴더의 그림을 기록 브랜치에 올려요. 이렇게 하면 여기서 볼 수 있어요.</p>
      <ol>
        <li>E2E 테스트 → 설정에서 <strong>캡처 폴더</strong>를 적어요. 예: <code>test-results</code></li>
        <li>검사 명령이 그 폴더에 그림을 남기게 해요. 예: Playwright 의 <code>screenshot: "on"</code> 이나 <code>page.screenshot({"{ path: \"test-results/home.png\" }"})</code></li>
        <li>PR 을 다시 테스트하면 여기에 나와요. png, jpg, gif, webp 만, 한 장 2MB, 40장까지예요.</li>
      </ol>
    </div>
  );
}

export function TestCapturesRoute(): JSX.Element {
  const tests: TestRows = useGetTestRows();
  const prs: number[] = [...new Set((tests.rows ?? []).map((row) => row.pr).filter((pr): pr is number => pr !== null))]
    .toSorted((a: number, b: number) => b - a);
  const [picked, pick] = usePickedPr(prs);
  const resultQuery: UseQueryResult<TestResult | null, Error> = useGetTestResult(picked);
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
    return <CaptureGuide hasPr={false} />;
  }
  const result: TestResult | null | undefined = resultQuery.data;
  const verdict = result ? verdictOfWord(result.verdict) : null;
  return (
    <div className={styles.page}>
      <PrPicker prs={prs} picked={picked} onPick={pick} />
      {resultQuery.isPending ? <QueryLoading /> : null}
      {resultQuery.isError ? <QueryErrorNotice error={resultQuery.error} /> : null}
      {result && verdict !== null
        ? (
          <div className={styles.reportHead}>
            <StatusBadge tone={VERDICT_TONE[verdict]} label={VERDICT_TEXT[verdict]} />
            <span className={styles.muted}>마지막 테스트 {dayText(result.at)} {clockText(result.at)}</span>
            {result.captures.length > 0 ? <span className={styles.muted}>캡처 {result.captures.length}장 · 그림을 누르면 새 탭에서 크게 봐요</span> : null}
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
            {result.captures.map((name: string) => <CaptureImage key={name} pr={picked} at={result.at} name={name} />)}
          </div>
        )
        : null}
    </div>
  );
}
