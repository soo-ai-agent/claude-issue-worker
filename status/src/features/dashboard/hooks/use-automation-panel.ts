import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

import { type ChangeAutomation, useChangeAutomation } from "@/features/dashboard/hooks/use-change-automation";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { useGetDispatchWorkflow } from "@/features/dashboard/hooks/use-get-dispatch-workflow";
import type { Board } from "@/types/board";
import type { Workflow } from "@/types/github/workflow";
import type { WorkflowRun } from "@/types/github/workflow-run";

const DISPATCH_RUN_COUNT: number = 5;

export type AutomationPanelView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly isRefetchError: boolean;
    // 자동화가 켜져 있다
    readonly isActive: boolean;
    // 최근 착수 실행 몇 개
    readonly dispatchRuns: readonly WorkflowRun[];
    readonly isEnabling: boolean;
    readonly enableError: Error | null;
    readonly enable: () => void;
    readonly isDisabling: boolean;
    readonly disableError: Error | null;
    // 자동화를 끈다. 요청이 끝나면(성공이든 실패든) onSettled 를 부른다
    readonly disable: (onSettled: () => void) => void;
  };

function isDispatchRun(run: WorkflowRun): boolean {
  return run.path.endsWith("/claude-dispatch.yml");
}

/** 자동화 화면이 그릴 값과 켜고 끄는 함수입니다. */
export function useAutomationPanel(): AutomationPanelView {
  const workflowQuery: UseQueryResult<Workflow, Error> = useGetDispatchWorkflow();
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const changeAutomation: ChangeAutomation = useChangeAutomation();
  const enabling: UseMutationResult<void, Error, void> = changeAutomation.enable;
  const disabling: UseMutationResult<void, Error, void> = changeAutomation.disable;

  function enable(): void {
    enabling.mutate();
  }

  function disable(onSettled: () => void): void {
    disabling.mutate(undefined, { onSettled: onSettled });
  }

  if (workflowQuery.isPending || boardQuery.isPending) {
    return { status: "pending" };
  }
  if (workflowQuery.isLoadingError) {
    return { status: "error", error: workflowQuery.error };
  }
  if (boardQuery.isLoadingError) {
    return { status: "error", error: boardQuery.error };
  }
  return {
    status: "success",
    isRefetchError: boardQuery.isRefetchError,
    isActive: workflowQuery.data.state === "active",
    dispatchRuns: boardQuery.data.runs.filter(isDispatchRun).slice(0, DISPATCH_RUN_COUNT),
    isEnabling: enabling.isPending,
    enableError: enabling.error,
    enable: enable,
    isDisabling: disabling.isPending,
    disableError: disabling.error,
    disable: disable,
  };
}
