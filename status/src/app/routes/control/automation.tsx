import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { type ChangeAutomation, useChangeAutomation } from "@/features/dashboard/hooks/use-change-automation";
import { useGetDispatchWorkflow } from "@/features/dashboard/hooks/use-get-dispatch-workflow";
import type { Workflow } from "@/types/github";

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
      <h2>자동화</h2>
      {isActive ? <p>자동화가 도는 중이에요.</p> : <p>자동화가 쉬는 중이에요.</p>}
      {isActive
        ? <button type="button" disabled={isChanging} onClick={(): void => disable.mutate()}>끄기</button>
        : <button type="button" disabled={isChanging} onClick={(): void => enable.mutate()}>켜기</button>}
      <p>끄면 새 이슈를 받지 않아요.</p>
      {enable.isError ? <QueryErrorNotice error={enable.error} /> : null}
      {disable.isError ? <QueryErrorNotice error={disable.error} /> : null}
    </section>
  );
}
