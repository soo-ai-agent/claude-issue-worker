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
import { Stage } from "@/features/dashboard/types/stage";
import { MODULE_TEXT, roleOfRun, targetOfRun } from "@/features/dashboard/utils/stage";
import { type RunStatus, statusOfRun } from "@/features/dashboard/utils/status-tone";
import type { Board } from "@/types/dashboard";
import type { WorkflowRun } from "@/types/github";
import { clockText, dayText } from "@/utils/time";
import styles from "@styles/components/ui/data-table.module.css";
import listStyles from "@styles/app/routes/issues/list.module.css";
import own from "@styles/app/routes/runs.module.css";

/** 오늘 시작한 것은 시각만, 그 전은 날짜만 보여 줍니다. 전체 시각은 title 에 둡니다. */
function shortTimeText(time: string): string {
  const isToday: boolean = new Date(time).toDateString() === new Date().toDateString();
  return isToday ? clockText(time) : dayText(time);
}

interface RunRowProps {
  readonly run: WorkflowRun;
  readonly isChanging: boolean;
  readonly onRerun: (runId: number) => void;
  readonly onCancel: (run: WorkflowRun) => void;
}

/** 역할 실행이면 일꾼·테스터·리뷰어처럼 우리말 이름을, 아니면 워크플로 이름을 돌려줍니다. */
function roleText(run: WorkflowRun): string {
  const role: Stage | null = roleOfRun(run);
  return role === null ? run.name : MODULE_TEXT[role];
}

function RunRow({ run, isChanging, onRerun, onCancel }: RunRowProps): JSX.Element {
  const status: RunStatus = statusOfRun(run);
  return (
    <tr className={listStyles.row}>
      <td>
        <span className={listStyles.title}>{roleText(run)}</span>
        <span className={`${listStyles.code} ${own.workflow}`}>{run.name}</span>
      </td>
      <td>{targetOfRun(run)}</td>
      <td><StatusBadge tone={status.tone} label={status.label} /></td>
      <td>
        <time dateTime={run.run_started_at} title={`${dayText(run.run_started_at)} ${clockText(run.run_started_at)}`}>
          {shortTimeText(run.run_started_at)}
        </time>
      </td>
      <td>
        <div className={`${styles.actions} ${listStyles.actions}`}>
          <a className="button" href={run.html_url} target="_blank" rel="noopener noreferrer">로그 보기</a>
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
      <PageHeader
        title="실행"
        description="일꾼, 테스터, 리뷰어가 GitHub Actions 에서 일한 기록이에요. 끝난 실행은 다시 돌리고, 도는 실행은 멈출 수 있어요."
      >
        {null}
      </PageHeader>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      {rerun.isError ? <QueryErrorNotice error={rerun.error} /> : null}
      {cancel.isError ? <QueryErrorNotice error={cancel.error} /> : null}
      <div className={styles.scroll}>
        <table className={styles.table} aria-label="최근 실행">
          <thead>
            <tr>
              <th scope="col">누가</th>
              <th scope="col">무엇을</th>
              <th scope="col">상태</th>
              <th scope="col">시작한 때</th>
              <th scope="col"><span className="sr-only">동작</span></th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run: WorkflowRun) => (
              <RunRow key={run.id} run={run} isChanging={isChanging} onRerun={rerun.mutate} onCancel={setCancelling} />
            ))}
          </tbody>
        </table>
        {runs.length === 0
          ? (
            <div className={`${styles.empty} ${listStyles.empty}`}>
              <p>아직 실행이 없어요.</p>
              <p className="caption">이슈를 맡기면 일꾼이 먼저 돌고, 그 기록이 여기에 쌓여요.</p>
            </div>
          )
          : null}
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
            <p>{cancelling.display_title} 에서 하던 일이 멈춰요.</p>
            <ul>
              <li>아직 올리지 않은 변경은 사라져요.</li>
              <li>일꾼, 테스터, 리뷰어의 실행이면 이슈나 PR 에 실패 알림 댓글이 남아요.</li>
              <li>PR 에서 돌던 실행이면 claude-halted 라벨이 붙어 그 PR 의 자동화가 멈춰요.</li>
            </ul>
          </ConfirmDialog>
        )
        : null}
    </section>
  );
}
