import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { type ChangeRun, useChangeRun } from "@/features/dashboard/hooks/use-change-run";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { type RunStatus, statusOfRun } from "@/features/dashboard/utils/status-tone";
import type { Board } from "@/types/dashboard";
import type { WorkflowRun } from "@/types/github";
import { clockText, dayText } from "@/utils/time";
import styles from "@styles/components/ui/data-table.module.css";

interface RunRowProps {
  readonly run: WorkflowRun;
  readonly isChanging: boolean;
  readonly onRerun: (runId: number) => void;
  readonly onCancel: (run: WorkflowRun) => void;
}

// 역할 실행은 run-name 끝에 "issue #N" 이나 "PR #N" 을 단다. run-name 이 있으면 name 도 같은 값이라
// name 과 견주지 않고 끝의 번호를 읽는다. 번호가 없으면(예전 템플릿의 run-name) 대상을 알 수 없다
function targetOfRun(run: WorkflowRun): string {
  const match: RegExpExecArray | null = /(issue|pr) #(\d+)\s*$/i.exec(run.display_title);
  if (match === null) {
    return "-";
  }
  return match[1].toLowerCase() === "issue" ? `이슈 #${match[2]}` : `PR #${match[2]}`;
}

function RunRow({ run, isChanging, onRerun, onCancel }: RunRowProps): JSX.Element {
  const status: RunStatus = statusOfRun(run);
  return (
    <tr>
      <td><a href={run.html_url}>{run.name}</a></td>
      <td>{targetOfRun(run)}</td>
      <td><StatusBadge tone={status.tone} label={status.label} /></td>
      <td>{dayText(run.run_started_at)} {clockText(run.run_started_at)}</td>
      <td>
        <div className={styles.actions}>
          {status.isFinished
            ? <button type="button" disabled={isChanging} onClick={(): void => onRerun(run.id)}>다시 돌리기</button>
            : <button type="button" data-variant="danger" disabled={isChanging} onClick={(): void => onCancel(run)}>취소</button>}
        </div>
      </td>
    </tr>
  );
}

export function RunListRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const changeRun: ChangeRun = useChangeRun();
  const rerun: UseMutationResult<void, Error, number> = changeRun.rerun;
  const cancel: UseMutationResult<void, Error, number> = changeRun.cancel;
  const [cancelling, setCancelling] = useState<WorkflowRun | null>(null);

  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  // 착수(claude-dispatch)는 10분마다 돌아 목록을 덮으므로 자동화 화면에서만 보인다
  const runs: readonly WorkflowRun[] = boardQuery.data.runs
    .filter((run: WorkflowRun) => !run.path.endsWith("/claude-dispatch.yml"));
  const isChanging: boolean = rerun.isPending || cancel.isPending;

  function confirmCancel(runId: number): void {
    cancel.mutate(runId, { onSettled: (): void => setCancelling(null) });
  }

  return (
    <section>
      <PageHeader title="실행" description="일꾼·테스터·리뷰어 워크플로의 최근 실행이에요. 끝난 실행을 다시 돌리거나 도는 실행을 멈출 수 있어요.">{null}</PageHeader>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      {rerun.isError ? <QueryErrorNotice error={rerun.error} /> : null}
      {cancel.isError ? <QueryErrorNotice error={cancel.error} /> : null}
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">역할</th>
              <th scope="col">대상</th>
              <th scope="col">상태</th>
              <th scope="col">시작</th>
              <th scope="col"><span className="sr-only">동작</span></th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run: WorkflowRun) => (
              <RunRow key={run.id} run={run} isChanging={isChanging} onRerun={rerun.mutate} onCancel={setCancelling} />
            ))}
          </tbody>
        </table>
        {runs.length === 0 ? <p className={styles.empty}>아직 실행이 없어요.</p> : null}
      </div>
      {cancelling !== null
        ? (
          <ConfirmDialog
            title={`${cancelling.name} 실행을 취소할까요?`}
            confirmLabel="실행 취소"
            isPending={cancel.isPending}
            onConfirm={(): void => confirmCancel(cancelling.id)}
            onClose={(): void => setCancelling(null)}
          >
            <p>
              {cancelling.display_title} 에서 하던 일이 멈추고, 아직 올리지 않은 변경은 사라져요.
              claude 역할의 실행이면 이슈나 PR 에 실패 알림이 남아요. PR 에서 돌던 실행이면 claude-halted 라벨이 붙어 그 PR 의 자동화가 멈춰요.
            </p>
          </ConfirmDialog>
        )
        : null}
    </section>
  );
}
