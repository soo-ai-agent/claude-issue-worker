import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TESTS_PATH } from "@/config/paths";
import { NoTester } from "@/features/tests/components/no-tester";
import { TestRunRow } from "@/features/tests/components/test-run-row";
import { type TestRunsView, useTestRuns } from "@/features/tests/hooks/use-test-runs";
import type { TestRow } from "@/features/tests/types/test-row";
import { runNameOf } from "@/features/tests/utils/tests";
import table from "@/components/ui/data-table.module.css";
import styles from "./tests.module.css";

/** E2E 테스트의 실행 기록 탭입니다. 실행마다 판정과 실행 상태를 보이고, 다시 돌리거나 취소해요. */
export function TestRuns(): JSX.Element {
  const runs: TestRunsView = useTestRuns();
  if (runs.status === "pending") {
    return <QueryLoading />;
  }
  if (runs.status === "error") {
    return <QueryErrorNotice error={runs.error} />;
  }
  if (runs.status === "absent") {
    return <NoTester />;
  }
  return (
    <div className={styles.page}>
      <p className={styles.muted}>
        <strong>판정</strong>은 테스터의 결론, <strong>실행</strong>은 작업이 끝까지 돌았는지예요.
      </p>
      <RefetchFailure isRefetchError={runs.isRefetchError} />
      {runs.rerunDoneName !== null ? <p role="status"><span className="data">{runs.rerunDoneName}</span> 테스트를 다시 띄웠어요. 몇 초 뒤 표 맨 위에 나와요.</p> : <></>}
      {runs.rerunError !== null ? <QueryErrorNotice error={runs.rerunError} /> : <></>}
      {runs.cancelError !== null ? <QueryErrorNotice error={runs.cancelError} /> : <></>}
      <div className={table.scroll}>
        <table className={table.table} aria-label="테스트 실행 기록">
          <thead>
            <tr>
              <th scope="col">PR</th>
              <th scope="col">판정</th>
              <th scope="col">실행</th>
              <th scope="col">시작</th>
              <th scope="col">걸린 시간</th>
              <th scope="col"><span className="sr-only">동작</span></th>
            </tr>
          </thead>
          <tbody>
            {runs.rows.map((row: TestRow): JSX.Element => (
              <TestRunRow key={row.run.id} row={row} now={runs.now} isChanging={runs.isChanging} onRerun={runs.askRerun} onCancel={runs.askCancel} />
            ))}
          </tbody>
        </table>
        {runs.rows.length === 0
          ? (
            <div className={table.empty}>
              <p>아직 테스트 실행이 없어요.</p>
              <p><Link to={TESTS_PATH}>개요 탭에서 첫 테스트 돌리기</Link></p>
            </div>
          )
          : <></>}
      </div>
      {/* 확인 창은 요청이 끝날 때까지 남는다. 실패는 창이 닫힌 뒤 표 위 알림으로 보인다 */}
      {runs.rerunning !== null
        ? (
          <ConfirmDialog
            title={`${runNameOf(runs.rerunning)} 테스트를 다시 돌릴까요?`}
            confirmLabel="다시 돌리기"
            isPending={runs.isRerunPending}
            onConfirm={runs.confirmRerun}
            onClose={runs.closeRerun}
          >
            <p>같은 PR 을 처음부터 다시 테스트해요. 통과하면 리뷰어를, 실패하면 일꾼을 띄워요. Claude 사용량이 들어요.</p>
          </ConfirmDialog>
        )
        : <></>}
      {runs.cancelling !== null
        ? (
          <ConfirmDialog
            title={`${runs.cancelling.run.display_title} 실행을 취소할까요?`}
            confirmLabel="실행 취소"
            isPending={runs.isCancelPending}
            onConfirm={runs.confirmCancel}
            onClose={runs.closeCancel}
          >
            <p>테스터가 하던 일이 멈추고, PR 에 실패 알림이 남고, 사람이 다시 맡기기 전까지 그 PR 의 자동화가 멈춰요.</p>
          </ConfirmDialog>
        )
        : <></>}
    </div>
  );
}
