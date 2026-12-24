import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { logPath } from "@/config/dashboard";
import { type ChangeRun, useChangeRun } from "@/features/dashboard/hooks/use-change-run";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { Stage } from "@/features/dashboard/types/stage";
import { MODULE_TEXT, roleOfRun, targetOfRun } from "@/features/dashboard/utils/stage";
import { type RunStatus, statusOfRun } from "@/features/dashboard/utils/status-tone";
import { useGetLogs } from "@/features/logs/hooks/use-get-logs";
import type { LogFile } from "@/features/logs/types/logs";
import { latestLogByRun, runKeyOf } from "@/features/logs/utils/logs";
import type { Board } from "@/types/dashboard";
import type { WorkflowRun } from "@/types/github";
import { fullTimeText, shortTimeText } from "@/utils/time";
import { StatusTone } from "@/types/status-tone";
import styles from "@styles/components/ui/data-table.module.css";
import own from "@styles/app/routes/runs.module.css";

interface RunRowProps {
  readonly run: WorkflowRun;
  // 엔진이 올린 로그. 없으면 링크를 걸지 않는다
  readonly log: LogFile | undefined;
  readonly isChanging: boolean;
  readonly isRerunning: boolean;
  readonly onRerun: (run: WorkflowRun) => void;
  readonly onCancel: (run: WorkflowRun) => void;
}

/** 역할 실행이면 일꾼·테스터·리뷰어처럼 우리말 이름을, 아니면 워크플로 이름을 돌려줍니다. */
function roleText(run: WorkflowRun): string {
  const role: Stage | null = roleOfRun(run);
  return role === null ? run.name : MODULE_TEXT[role];
}

function RunRow({ run, log, isChanging, isRerunning, onRerun, onCancel }: RunRowProps): JSX.Element {
  const status: RunStatus = statusOfRun(run);
  const target: string | null = targetOfRun(run);
  return (
    <tr>
      <td>
        <span className="data">{roleText(run)}</span>
      </td>
      {/* 번호를 못 찾은 실행은 실행 제목으로 무엇을 했는지 보여 준다 */}
      <td>{target ?? <span className="data-muted">{run.display_title}</span>}</td>
      <td><StatusBadge tone={status.tone} label={status.label} /></td>
      <td>
        <time dateTime={run.run_started_at} title={fullTimeText(run.run_started_at)}>
          {shortTimeText(run.run_started_at)}
        </time>
      </td>
      <td>
        <div className={styles.actions}>
          {log === undefined ? null : <Link to={logPath(log.role, runKeyOf(log))} aria-label={`${roleText(run)} ${run.id} 로그`}>로그</Link>}
          <a href={run.html_url} target="_blank" rel="noopener noreferrer">Actions 보기</a>
          {status.isFinished
            ? <button type="button" disabled={isChanging} onClick={(): void => onRerun(run)}>{isRerunning ? "요청 중…" : "다시 돌리기"}</button>
            : <button type="button" data-variant="danger" disabled={isChanging} onClick={(): void => onCancel(run)}>취소</button>}
        </div>
      </td>
    </tr>
  );
}

export function RunListRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  // 로그 목록은 한 번에 읽는 트리 하나라 행마다 요청하지 않는다. 못 읽으면 링크만 빠진다
  const logs: Map<number, LogFile> = latestLogByRun(useGetLogs().data?.files ?? []);
  const changeRun: ChangeRun = useChangeRun();
  const rerun: UseMutationResult<void, Error, number> = changeRun.rerun;
  const cancel: UseMutationResult<void, Error, number> = changeRun.cancel;
  const [cancelling, setCancelling] = useState<WorkflowRun | null>(null);
  const [rerunning, setRerunning] = useState<WorkflowRun | null>(null);

  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  // 착수(claude-dispatch)는 10분마다 돌아 목록을 덮으므로 자동화 화면과 로그의 착수 탭에서 보인다
  const runs: readonly WorkflowRun[] = boardQuery.data.runs
    .filter((run: WorkflowRun) => !run.path.endsWith("/claude-dispatch.yml"));
  const isChanging: boolean = rerun.isPending || cancel.isPending;
  const statuses: readonly RunStatus[] = runs.map(statusOfRun);
  const runningCount: number = statuses.filter((status: RunStatus) => !status.isFinished).length;
  const failedCount: number = statuses.filter((status: RunStatus) => status.tone === StatusTone.FAILED).length;

  function confirmCancel(runId: number): void {
    cancel.mutate(runId, { onSettled: (): void => setCancelling(null) });
  }

  function confirmRerun(runId: number): void {
    rerun.mutate(runId, { onSettled: (): void => setRerunning(null) });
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
      {runs.length === 0
        ? null
        : (
          <p className={own.summary} aria-live="polite">
            {failedCount === 0 && runningCount === 0
              ? <>최근 <span className="data">{runs.length}</span>번 실행이 모두 잘 끝났어요.</>
              : <>최근 <span className="data">{runs.length}</span>번 가운데 도는 중 <span className="data">{runningCount}</span>, 실패 <span className="data">{failedCount}</span>번이에요.</>}
          </p>
        )}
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
              <RunRow
                key={run.id}
                run={run}
                log={logs.get(run.id)}
                isChanging={isChanging}
                isRerunning={rerun.isPending && rerun.variables === run.id}
                onRerun={setRerunning}
                onCancel={setCancelling}
              />
            ))}
          </tbody>
        </table>
        {runs.length === 0
          ? (
            <div className={styles.empty}>
              <p>아직 실행이 없어요.</p>
              <p>이슈를 맡기면 일꾼이 먼저 돌고, 그 기록이 여기에 쌓여요.</p>
            </div>
          )
          : null}
      </div>
      {cancelling !== null
        ? (
          <ConfirmDialog
            title={`${roleText(cancelling)} 실행을 취소할까요?`}
            confirmLabel="실행 취소"
            isPending={cancel.isPending}
            onConfirm={(): void => confirmCancel(cancelling.id)}
            onClose={(): void => setCancelling(null)}
          >
            <p><span className="data">{cancelling.display_title}</span> 에서 하던 일이 멈춰요.</p>
            <ul>
              <li>아직 올리지 않은 변경은 사라져요.</li>
              <li>일꾼, 테스터, 리뷰어의 실행이면 이슈나 PR 에 실패 알림 댓글이 남아요.</li>
              <li>PR 에서 돌던 실행이면 그 PR 은 멈춤 상태가 되어 자동화가 더 손대지 않아요.</li>
            </ul>
          </ConfirmDialog>
        )
        : null}
      {rerunning !== null
        ? (
          <ConfirmDialog
            title={`${roleText(rerunning)} 실행을 다시 돌릴까요?`}
            confirmLabel="다시 돌리기"
            isPending={rerun.isPending}
            onConfirm={(): void => confirmRerun(rerunning.id)}
            onClose={(): void => setRerunning(null)}
          >
            <p><span className="data">{rerunning.display_title}</span> 을 처음부터 다시 해요.</p>
          </ConfirmDialog>
        )
        : null}
    </section>
  );
}
