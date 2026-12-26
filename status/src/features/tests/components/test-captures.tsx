import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Section } from "@/components/ui/section";
import { CaptureFile } from "@/features/tests/components/capture-file";
import { CaptureGroupSection } from "@/features/tests/components/capture-group-section";
import { CaptureGuide } from "@/features/tests/components/capture-guide";
import { CaptureResultHead } from "@/features/tests/components/capture-result-head";
import { CaptureViewer } from "@/features/tests/components/capture-viewer";
import { NoTester } from "@/features/tests/components/no-tester";
import { PrPicker } from "@/features/tests/components/pr-picker";
import { type TestCapturesView, useTestCaptures } from "@/features/tests/hooks/use-test-captures";
import type { Capture } from "@/features/tests/types/capture";
import type { CaptureGroup } from "@/features/tests/types/capture-group";
import styles from "./tests.module.css";

/** E2E 테스트의 캡처 탭입니다. 고른 PR 의 화면 테스트가 남긴 그림을 종류별로 보여 주고, 누르면 크게 봐요. */
export function TestCaptures(): JSX.Element {
  const view: TestCapturesView = useTestCaptures();
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  if (view.status === "absent") {
    return <NoTester />;
  }
  if (view.status === "empty") {
    return <div className={styles.page}><CaptureGuide hasPr={false} /></div>;
  }
  return (
    <div className={styles.page}>
      <PrPicker prs={view.prs} picked={view.picked} onPick={view.pick} />
      {view.isResultPending ? <QueryLoading /> : <></>}
      {view.resultError !== null ? <QueryErrorNotice error={view.resultError} /> : <></>}
      {view.head !== null ? <CaptureResultHead head={view.head} /> : <></>}
      {view.hasNoCapture ? <CaptureGuide hasPr /> : <></>}
      {view.isCapturePending ? <QueryLoading /> : <></>}
      {view.groups.map((group: CaptureGroup): JSX.Element => <CaptureGroupSection key={group.kind} group={group} onOpen={view.view} />)}
      {view.files.length === 0
        ? <></>
        : (
          <Section title={`그리지 못한 파일 ${view.files.length}개`} card={false}>
            <ul className={styles.captureFiles}>{view.files.map((capture: Capture): JSX.Element => <CaptureFile key={capture.name} capture={capture} />)}</ul>
          </Section>
        )}
      {view.viewingIndex === -1
        ? <></>
        : <CaptureViewer images={view.shots} index={view.viewingIndex} onMove={view.move} onClose={view.close} />}
    </div>
  );
}
