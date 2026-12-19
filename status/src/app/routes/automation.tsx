import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { AutomationFlow } from "@/features/dashboard/components/automation-flow";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { createCards } from "@/features/dashboard/utils/stage";
import { type RunStatus, statusOfRun } from "@/features/dashboard/utils/status-tone";
import type { Board } from "@/types/dashboard";
import { clockText, dayText } from "@/utils/time";
import tableStyles from "@styles/components/ui/data-table.module.css";
import { type ChangeAutomation, useChangeAutomation } from "@/features/dashboard/hooks/use-change-automation";
import { useGetDispatchWorkflow } from "@/features/dashboard/hooks/use-get-dispatch-workflow";
import { StatusBadge } from "@/components/ui/status-badge";
import type { Workflow, WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/status-tone";

const DISPATCH_RUN_COUNT: number = 5;

function DispatchRunRow({ run }: { run: WorkflowRun }): JSX.Element {
  const status: RunStatus = statusOfRun(run);
  return (
    <tr>
      <td>{dayText(run.run_started_at)} {clockText(run.run_started_at)}</td>
      <td><StatusBadge tone={status.tone} label={status.label} /></td>
      <td><a href={run.html_url}>{run.display_title}</a></td>
    </tr>
  );
}

export function AutomationRoute(): JSX.Element {
  const workflowQuery: UseQueryResult<Workflow, Error> = useGetDispatchWorkflow();
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const changeAutomation: ChangeAutomation = useChangeAutomation();
  const enable: UseMutationResult<void, Error, void> = changeAutomation.enable;
  const disable: UseMutationResult<void, Error, void> = changeAutomation.disable;

  if (workflowQuery.isPending || boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (workflowQuery.isLoadingError) {
    return <QueryErrorNotice error={workflowQuery.error} />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const isChanging: boolean = enable.isPending || disable.isPending;
  const isActive: boolean = workflowQuery.data.state === "active";
  const dispatchRuns: WorkflowRun[] = boardQuery.data.runs
    .filter((run: WorkflowRun) => run.path.endsWith("/claude-dispatch.yml"))
    .slice(0, DISPATCH_RUN_COUNT);
  return (
    <section>
      <PageHeader title="자동화" description="착수부터 머지까지 역할이 이어지는 흐름이에요. 여기서 자동화를 켜고 끌 수 있어요.">
        {isActive
          ? <button type="button" data-variant="danger" disabled={isChanging} onClick={(): void => disable.mutate()}>끄기</button>
          : <button type="button" data-variant="primary" disabled={isChanging} onClick={(): void => enable.mutate()}>켜기</button>}
      </PageHeader>
      {isActive
        ? <StatusBadge tone={StatusTone.RUNNING} label="도는 중" />
        : <StatusBadge tone={StatusTone.WAITING} label="쉬는 중" />}
      <p>
        끄면 claude-dispatch 만 멈춰요. 새 이슈 착수, 사용량 한도 뒤 이어 돌기, CI 고치기, 병합 관문, 머지된 PR 의 정리가 멈춰요.
        이미 착수한 이슈는 일꾼, 테스트, 리뷰가 서로를 바로 띄우므로 재작업 상한까지 계속 돌 수 있어요.
      </p>
      {enable.isError ? <QueryErrorNotice error={enable.error} /> : null}
      {disable.isError ? <QueryErrorNotice error={disable.error} /> : null}
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <h3>어떻게 도나요</h3>
      <AutomationFlow cards={createCards(boardQuery.data)} />
      <p>테스트, 리뷰, CI 가 실패하면 작업으로 돌아가요. 재작업이 상한을 넘으면 멈추고 사람을 기다려요. 사용량 한도에 걸리면 리셋 뒤 이어서 돌아요.</p>
      <h3>최근 착수 실행</h3>
      <div className={tableStyles.scroll}>
        <table className={tableStyles.table}>
          <thead>
            <tr>
              <th scope="col">시작</th>
              <th scope="col">상태</th>
              <th scope="col">실행</th>
            </tr>
          </thead>
          <tbody>
            {dispatchRuns.map((run: WorkflowRun) => <DispatchRunRow key={run.id} run={run} />)}
          </tbody>
        </table>
        {dispatchRuns.length === 0 ? <p className={tableStyles.empty}>최근 실행 목록에 착수 실행이 없어요.</p> : null}
      </div>
    </section>
  );
}
