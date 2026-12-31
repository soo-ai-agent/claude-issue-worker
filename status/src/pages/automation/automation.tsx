import { type UseQueryResult } from "@tanstack/react-query";
import { useState, type JSX } from "react";
import { Link } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import tableStyles from "@/components/ui/data-table.module.css";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { TimeText } from "@/components/ui/time-text";
import { EngineWorkflow, RoleKey } from "@/config/engine";
import { ISSUES_FLOW_PATH, LOGS_PATH, SETTINGS_AUTOMATION_PATH } from "@/config/paths";
import styles from "@/features/dashboard/components/automation/automation-panel.module.css";
import { useChangeAutomation } from "@/features/dashboard/hooks/use-change-automation";
import { RunBadge } from "@/features/logs/components/run-badge";
import { EngineMissingNotice } from "@/features/settings/components/engine-missing-notice";
import { isNotFound } from "@/lib/error-message";
import type { Workflow } from "@/types/github/workflow";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Board } from "@/types/board";
import { StatusTone } from "@/types/status-tone";
import { PageContainer } from "@/components/layouts/page-container";
import baseStyles from "@/components/ui/base.module.css";
import { useGetBoard } from "@/hooks/use-get-board";
import { useGetDispatchWorkflow } from "@/features/dashboard/hooks/use-get-dispatch-workflow";

const DISPATCH_RUN_COUNT: number = 5;

export function AutomationRoute(): JSX.Element {
  return (
    <PageContainer>
      <AutomationContent />
    </PageContainer>
  );
}

function AutomationContent(): JSX.Element {
  const workflowQuery: UseQueryResult<Workflow, Error> = useGetDispatchWorkflow();
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const { enable, disable } = useChangeAutomation();
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  if (workflowQuery.isPending || boardQuery.isPending) {
    return <QueryLoading />;
  }
  // 저장소를 읽지 못하는 토큰이면 착수 파일도 404 로 와서, 저장소 오류를 먼저 본다
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }
  if (workflowQuery.isLoadingError && isNotFound(workflowQuery.error)) {
    return <EngineMissingNotice />;
  }
  if (workflowQuery.isLoadingError) {
    return <QueryErrorNotice error={workflowQuery.error} />;
  }

  const isAutomationOn: boolean = workflowQuery.data.state === "active";
  const isChanging: boolean = enable.isPending || disable.isPending;
  const dispatchRuns: WorkflowRun[] = boardQuery.data.runs.filter((run: WorkflowRun): boolean => run.path.endsWith(`/${EngineWorkflow.DISPATCH}`));

  function closeConfirm(): void {
    setIsConfirming(false);
  }

  function turnOff(): void {
    disable.mutate(undefined, { onSettled: closeConfirm });
  }

  return (
    <section>
      <PageHeader title="자동화" description="이슈를 스스로 찾아 맡는 자동화를 켜고 꺼요.">
        {isAutomationOn ? (
          <Button data-variant="danger" disabled={isChanging} onClick={(): void => setIsConfirming(true)}>
            {disable.isPending ? "끄는 중…" : "자동화 끄기"}
          </Button>
        ) : (
          <Button data-variant="primary" disabled={isChanging} onClick={(): void => enable.mutate()}>
            {enable.isPending ? "켜는 중…" : "자동화 켜기"}
          </Button>
        )}
      </PageHeader>
      {enable.error !== null ? <QueryErrorNotice error={enable.error} /> : <></>}
      {disable.error !== null ? <QueryErrorNotice error={disable.error} /> : <></>}
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <CurrentState isAutomationOn={isAutomationOn} />
      <DispatchRuns runs={dispatchRuns.slice(0, DISPATCH_RUN_COUNT)} />
      {isConfirming ? <TurnOffDialog isPending={disable.isPending} onConfirm={turnOff} onClose={closeConfirm} /> : <></>}
    </section>
  );
}

function CurrentState({ isAutomationOn }: { isAutomationOn: boolean }): JSX.Element {
  return (
    <Section title="지금 상태">
      {isAutomationOn ? (
        <p className={styles.statusText}>
          <StatusBadge tone={StatusTone.OK} label="켜져 있어요" />
          <span>10분마다 맡길 이슈를 찾고, 멈춘 일을 이어 가요.</span>
        </p>
      ) : (
        <p className={styles.statusText}>
          <StatusBadge tone={StatusTone.IDLE} label="꺼져 있어요" />
          <span>켜기 전까지 새 이슈를 맡지 않아요.</span>
        </p>
      )}
      <p className={styles.more}>
        <Link to={ISSUES_FLOW_PATH}>단계별 흐름 보기</Link>
        {" · "}
        <Link to={SETTINGS_AUTOMATION_PATH}>멈추기까지의 실패 횟수, 자동 병합 바꾸기</Link>
      </p>
    </Section>
  );
}

function DispatchRuns({ runs }: { runs: WorkflowRun[] }): JSX.Element {
  return (
    <Section title="최근 착수 실행" actions={<Link to={`${LOGS_PATH}?role=${RoleKey.DISPATCH}`}>착수 기록 모두 보기</Link>} card={false}>
      <div className={tableStyles.scroll}>
        <table className={tableStyles.table} aria-label="최근 착수 실행">
          <thead>
            <tr>
              <th scope="col">시작한 때</th>
              <th scope="col">실행</th>
              <th scope="col">
                <span className={baseStyles.srOnly}>동작</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {runs.map(
              (run: WorkflowRun): JSX.Element => (
                <DispatchRunRow key={run.id} run={run} />
              ),
            )}
          </tbody>
        </table>
        {runs.length === 0 ? (
          <div className={tableStyles.empty}>
            <p>최근 실행 가운데 착수 실행이 없어요.</p>
          </div>
        ) : (
          <></>
        )}
      </div>
    </Section>
  );
}

function DispatchRunRow({ run }: { run: WorkflowRun }): JSX.Element {
  return (
    <tr>
      <td>
        <TimeText time={run.run_started_at} />
      </td>
      <td>
        <RunBadge run={run} />
      </td>
      <td>
        <div className={tableStyles.actions}>
          <a href={run.html_url} target="_blank" rel="noopener noreferrer">
            GitHub 에서 보기<span className={baseStyles.srOnly}> (새 탭)</span>
          </a>
        </div>
      </td>
    </tr>
  );
}

interface TurnOffDialogProps {
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

function TurnOffDialog({ isPending, onConfirm, onClose }: TurnOffDialogProps): JSX.Element {
  return (
    <ConfirmDialog title="자동화를 끌까요?" confirmLabel="자동화 끄기" isPending={isPending} onConfirm={onConfirm} onClose={onClose}>
      <p>끄면 이 일들이 멈춰요.</p>
      <ul>
        <li>새 이슈 착수</li>
        <li>사용량 한도가 풀린 뒤 이어 돌기</li>
        <li>CI 실패 고치기와 병합 관문 확인</li>
        <li>병합된 PR 정리</li>
      </ul>
      <p>이미 착수한 이슈는 일꾼, 테스터, 리뷰어가 서로를 바로 불러, 설정의 「멈추기까지의 실패 횟수」에 닿을 때까지 계속 돌아요.</p>
    </ConfirmDialog>
  );
}
