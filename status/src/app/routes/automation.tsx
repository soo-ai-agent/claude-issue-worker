import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { AutomationFlow } from "@/features/dashboard/components/automation-flow";
import { type ChangeAutomation, useChangeAutomation } from "@/features/dashboard/hooks/use-change-automation";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { useGetDispatchWorkflow } from "@/features/dashboard/hooks/use-get-dispatch-workflow";
import { createCards } from "@/features/dashboard/utils/stage";
import { type RunStatus, statusOfRun } from "@/features/dashboard/utils/status-tone";
import type { Board } from "@/types/dashboard";
import type { Workflow, WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import { fullTimeText, shortTimeText } from "@/utils/time";
import tableStyles from "@styles/components/ui/data-table.module.css";
import own from "@styles/app/routes/automation.module.css";

const DISPATCH_RUN_COUNT: number = 5;

function DispatchRunRow({ run }: { run: WorkflowRun }): JSX.Element {
  const status: RunStatus = statusOfRun(run);
  return (
    <tr>
      <td>
        <time dateTime={run.run_started_at} title={fullTimeText(run.run_started_at)}>{shortTimeText(run.run_started_at)}</time>
      </td>
      <td><StatusBadge tone={status.tone} label={status.label} /></td>
      <td className={tableStyles.wrap}>{run.display_title}</td>
      <td>
        <div className={tableStyles.actions}>
          <a href={run.html_url} target="_blank" rel="noopener noreferrer">로그 보기</a>
        </div>
      </td>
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
      <PageHeader
        title="자동화"
        description="이슈를 고르고, 일꾼, 테스터, 리뷰어를 차례로 부르는 흐름이에요. 여기서 자동화를 켜고 끌 수 있어요."
      >
        {isActive
          ? <button type="button" data-variant="danger" disabled={isChanging} onClick={(): void => disable.mutate()}>자동화 끄기</button>
          : <button type="button" data-variant="primary" disabled={isChanging} onClick={(): void => enable.mutate()}>자동화 켜기</button>}
      </PageHeader>
      {enable.isError ? <QueryErrorNotice error={enable.error} /> : null}
      {disable.isError ? <QueryErrorNotice error={disable.error} /> : null}
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <Section title="지금 상태">
        <p className={own.statusText}>
          {isActive
            ? <StatusBadge tone={StatusTone.OK} label="켜져 있어요" />
            : <StatusBadge tone={StatusTone.IDLE} label="꺼져 있어요" />}
          <span>
            {isActive
              ? "착수(claude-dispatch)가 10분마다 돌며 맡길 이슈를 찾고, 멈춘 일을 이어 가요."
              : "착수(claude-dispatch)가 멈춰 있어요. 새 이슈를 맡기려면 오른쪽 위에서 자동화를 켜 주세요."}
          </span>
        </p>
        <div className={own.effects}>
          <div>
            <h4>끄면 멈추는 일</h4>
            <ul>
              <li>새 이슈 착수</li>
              <li>사용량 한도가 풀린 뒤 이어 돌기</li>
              <li>CI 실패 고치기와 병합 관문 확인</li>
              <li>머지된 PR 정리</li>
            </ul>
          </div>
          <div>
            <h4>꺼도 이어지는 일</h4>
            <ul>
              <li>이미 착수한 이슈는 일꾼, 테스터, 리뷰어가 서로를 바로 불러 재작업 상한까지 계속 돌아요.</li>
            </ul>
          </div>
        </div>
      </Section>
      <Section title="어떻게 도나요" description="이슈는 왼쪽에서 오른쪽으로 나아가요. 칸마다 지금 그 단계에 있는 이슈 수를 보여 줘요." card={false}>
        <AutomationFlow cards={createCards(boardQuery.data)} />
        <ul className={own.notes}>
          <li>테스트, 리뷰, CI 가 실패하면 작업 단계로 돌아가요.</li>
          <li>재작업이 상한을 넘으면 멈추고 사람을 기다려요.</li>
          <li>사용량 한도에 걸리면 한도가 풀린 뒤 이어서 돌아요.</li>
        </ul>
      </Section>
      <Section
        title="최근 착수 실행"
        description={`착수가 돈 최근 ${DISPATCH_RUN_COUNT}번이에요. 로그 보기를 누르면 GitHub 에서 열려요.`}
        card={false}
      >
        <div className={tableStyles.scroll}>
          <table className={tableStyles.table} aria-label="최근 착수 실행">
            <thead>
              <tr>
                <th scope="col">시작한 때</th>
                <th scope="col">상태</th>
                <th scope="col">무엇을</th>
                <th scope="col"><span className="sr-only">동작</span></th>
              </tr>
            </thead>
            <tbody>
              {dispatchRuns.map((run: WorkflowRun) => <DispatchRunRow key={run.id} run={run} />)}
            </tbody>
          </table>
          {dispatchRuns.length === 0
            ? (
              <div className={tableStyles.empty}>
                <p>최근 실행 가운데 착수 실행이 없어요.</p>
                <p>{isActive ? "자동화가 켜져 있으니 10분 안에 첫 실행이 보여요." : "자동화를 켜면 10분 안에 첫 실행이 보여요."}</p>
              </div>
            )
            : null}
        </div>
      </Section>
    </section>
  );
}
