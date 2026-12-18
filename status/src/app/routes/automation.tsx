import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { type ChangeAutomation, useChangeAutomation } from "@/features/dashboard/hooks/use-change-automation";
import { useGetDispatchWorkflow } from "@/features/dashboard/hooks/use-get-dispatch-workflow";
import { StatusBadge } from "@/components/ui/status-badge";
import type { Workflow } from "@/types/github";
import { StatusTone } from "@/types/status-tone";

export function AutomationRoute(): JSX.Element {
  const workflowQuery: UseQueryResult<Workflow, Error> = useGetDispatchWorkflow();
  const changeAutomation: ChangeAutomation = useChangeAutomation();
  const enable: UseMutationResult<void, Error, void> = changeAutomation.enable;
  const disable: UseMutationResult<void, Error, void> = changeAutomation.disable;

  if (workflowQuery.isPending) {
    return <QueryLoading />;
  }
  if (workflowQuery.isLoadingError) {
    return <QueryErrorNotice error={workflowQuery.error} />;
  }

  const isChanging: boolean = enable.isPending || disable.isPending;
  const isActive: boolean = workflowQuery.data.state === "active";
  return (
    <section>
      <PageHeader title="자동화">
        {isActive
          ? <button type="button" data-variant="danger" disabled={isChanging} onClick={(): void => disable.mutate()}>끄기</button>
          : <button type="button" data-variant="primary" disabled={isChanging} onClick={(): void => enable.mutate()}>켜기</button>}
      </PageHeader>
      {isActive
        ? <StatusBadge tone={StatusTone.Running} label="도는 중" />
        : <StatusBadge tone={StatusTone.Waiting} label="쉬는 중" />}
      <p>끄면 새 이슈를 받지 않아요. 이미 도는 실행은 끝까지 가요.</p>
      {enable.isError ? <QueryErrorNotice error={enable.error} /> : null}
      {disable.isError ? <QueryErrorNotice error={disable.error} /> : null}
    </section>
  );
}
