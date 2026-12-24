import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { REPOSITORY, TESTS_PATH } from "@/config/dashboard";
import { CaptureViewer, type ViewerImage } from "@/features/tests/components/capture-viewer";
import { NoTester } from "@/features/tests/components/no-tester";
import { PrPicker } from "@/features/tests/components/pr-picker";
import { type Capture, useGetCaptures } from "@/features/tests/hooks/use-get-captures";
import { useGetTestFile } from "@/features/tests/hooks/use-get-test-file";
import { useGetTestResult } from "@/features/tests/hooks/use-get-test-result";
import { type TestRows, useGetTestRows } from "@/features/tests/hooks/use-get-test-rows";
import { useObjectUrl } from "@/features/tests/hooks/use-object-url";
import { usePickedPr } from "@/features/tests/hooks/use-picked-pr";
import type { TestResult, TestVerdict } from "@/features/tests/types/tests";
import {
  CaptureKind, type TestStep, VERDICT_TEXT, VERDICT_TONE, captureKindOf, captureTitle, frameRatioOf, isCutInFrame, stepOfCapture, testStepsOf,
  verdictOfWord,
} from "@/features/tests/utils/tests";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/app/routes/tests/tests.module.css";

const KIND_TITLE: Record<CaptureKind, string> = {
  [CaptureKind.WEB]: "웹 화면",
  [CaptureKind.MOBILE]: "모바일 화면",
};

const KIND_HINT: Record<CaptureKind, string> = {
  [CaptureKind.WEB]: "컴퓨터 브라우저 폭으로 찍은 화면이에요.",
  [CaptureKind.MOBILE]: "휴대폰 폭으로 찍은 화면이에요.",
};

// 그림으로 읽힌 캡처
interface CaptureShot extends ViewerImage {
  readonly step: TestStep | null;
}

function CaptureCard({ shot, onOpen }: { readonly shot: CaptureShot; readonly onOpen: () => void }): JSX.Element {
  const url: string | null = useObjectUrl(shot.blob);
  const isCut: boolean = isCutInFrame(shot.width, shot.height);
  return (
    <figure className={styles.capture}>
      {/* 틀은 그림의 실제 비율 그대로다. 아주 긴 그림만 위쪽을 보이고, 눌러서 전부 본다 */}
      <button
        type="button"
        className={styles.shot}
        style={{ aspectRatio: frameRatioOf(shot.width, shot.height) }}
        aria-label={`${shot.title} 화면 캡처 크게 보기`}
        onClick={onOpen}
      >
        {/* 작은 그림은 틀 폭까지 늘리지 않는다. 늘리면 뭉개진다 */}
        {url === null ? null : <img src={url} alt="" style={{ maxWidth: shot.width }} />}
        {isCut ? <span className={styles.cut}>아래로 더 있어요 · 누르면 전부 봐요</span> : null}
      </button>
      <figcaption>
        {/* 보고에서 찾은 테스트 이름이 가장 읽기 쉽다. 못 찾으면 폴더 이름을 풀어 쓴다 */}
        {shot.title === shot.name ? null : <span className={styles.captureTitle}>{shot.title}</span>}
        {shot.step === null ? null : <span className={styles.captureSteps}><span className={styles.captureLabel}>하는 일</span> {shot.step.steps}</span>}
        <span>{shot.name} · {shot.width}×{shot.height}</span>
      </figcaption>
    </figure>
  );
}

// 그리지 못한 캡처: 그림이 아닌 파일(글 파일 등)과 읽지 못한 파일
function CaptureFile({ capture }: { readonly capture: Capture }): JSX.Element {
  const url: string | null = useObjectUrl(capture.loaded?.blob ?? null);
  return (
    <li>
      <span className="data">{capture.name}</span>
      {capture.loaded === null
        ? <span className={styles.warn}>읽지 못했어요.</span>
        : url === null ? null : <a href={url} target="_blank" rel="noopener noreferrer">새 탭에서 열기<span className="sr-only"> — {capture.name}</span></a>}
    </li>
  );
}

function CaptureGuide({ hasPr }: { readonly hasPr: boolean }): JSX.Element {
  return (
    <EmptyState
      title={hasPr ? "이 PR 에는 볼 캡처가 없어요." : "아직 테스트한 PR 이 없어 볼 캡처가 없어요."}
      description="테스터는 테스트가 끝날 때마다 캡처 폴더의 그림을 기록 브랜치에 올려요. 남기는 법은 설정 탭에 있어요."
      action={<Link className="button" to={`${TESTS_PATH}/settings`}>캡처 폴더 정하기</Link>}
    />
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
  const captures: Capture[] = useGetCaptures(picked, resultQuery.data?.at ?? "", resultQuery.data?.captures ?? []);
  // 크게 보고 있는 그림의 파일 이름. PR 을 바꿔 그 그림이 없어지면 창도 닫힌다
  const [viewing, setViewing] = useState<string | null>(null);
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
  const shots: CaptureShot[] = captures.flatMap((capture: Capture): CaptureShot[] => {
    if (capture.loaded === null || capture.loaded.size === null) {
      return [];
    }
    const step: TestStep | null = stepOfCapture(capture.name, steps);
    return [{ name: capture.name, title: step?.name ?? captureTitle(capture.name) ?? capture.name, blob: capture.loaded.blob, ...capture.loaded.size, step: step }];
  });
  // 웹 화면을 먼저, 모바일 화면을 다음에 둔다. 크게 보는 창에서 넘기는 순서도 같다
  const groups: readonly (readonly [CaptureKind, CaptureShot[]])[] = [CaptureKind.WEB, CaptureKind.MOBILE]
    .map((kind: CaptureKind) => [kind, shots.filter((shot: CaptureShot) => captureKindOf(shot.width, shot.height) === kind)] as const);
  const ordered: CaptureShot[] = groups.flatMap(([, list]) => list);
  const files: Capture[] = captures.filter((capture: Capture) => !capture.isPending && (capture.loaded === null || capture.loaded.size === null));
  const viewingIndex: number = ordered.findIndex((shot: CaptureShot) => shot.name === viewing);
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
            {result.captures.length > 0 ? <span className={styles.muted}>캡처 <span className="data-muted">{result.captures.length}장</span> · 그림을 누르면 크게 봐요</span> : null}
            {result.run === null
              ? null
              : <a href={`https://github.com/${REPOSITORY}/actions/runs/${result.run}`} target="_blank" rel="noopener noreferrer">실행 보기(새 탭)</a>}
          </div>
        )
        : null}
      {resultQuery.isSuccess && (!result || result.captures.length === 0)
        ? <CaptureGuide hasPr />
        : null}
      {captures.some((capture: Capture) => capture.isPending) ? <QueryLoading /> : null}
      {groups.filter(([, list]) => list.length > 0).map(([kind, list]) => (
        <Section key={kind} title={`${KIND_TITLE[kind]} ${list.length}장`} description={KIND_HINT[kind]} card={false}>
          <div className={styles.captures} data-kind={kind}>
            {list.map((shot: CaptureShot) => <CaptureCard key={shot.name} shot={shot} onOpen={(): void => setViewing(shot.name)} />)}
          </div>
        </Section>
      ))}
      {files.length === 0
        ? null
        : (
          <Section title={`그리지 못한 파일 ${files.length}개`} description="그림이 아니거나 읽지 못한 파일이라 여기에 그리지 않아요." card={false}>
            <ul className={styles.captureFiles}>{files.map((capture: Capture) => <CaptureFile key={capture.name} capture={capture} />)}</ul>
          </Section>
        )}
      {viewingIndex === -1
        ? null
        : (
          <CaptureViewer
            images={ordered}
            index={viewingIndex}
            onMove={(index: number): void => setViewing(ordered[index].name)}
            onClose={(): void => setViewing(null)}
          />
        )}
    </div>
  );
}
