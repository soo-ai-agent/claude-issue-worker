import { useChangeAutomation } from "@/features/dashboard/hooks/use-change-automation";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { useGetDispatchWorkflow } from "@/features/dashboard/hooks/use-get-dispatch-workflow";
import type { WorkflowRun } from "@/types/github/workflow-run";

const DISPATCH_RUN_COUNT = 5;

export type AutomationPanelView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | {
      status: "success";
      isRefetchError: boolean;
      isAutomationOn: boolean;
      dispatchRuns: WorkflowRun[];
      isEnabling: boolean;
      enableError: Error | null;
      enable: () => void;
      isDisabling: boolean;
      disableError: Error | null;
      disable: (onSettled: () => void) => void;
    };

function isDispatchRun(run: WorkflowRun): boolean {
  return run.path.endsWith("/claude-dispatch.yml");
}

export function useAutomationPanel(): AutomationPanelView {
  const workflowQuery = useGetDispatchWorkflow();
  const boardQuery = useGetBoard();
  const changeAutomation = useChangeAutomation();
  const enabling = changeAutomation.enable;
  const disabling = changeAutomation.disable;

  function enable() {
    enabling.mutate();
  }

  function disable(onSettled: () => void) {
    disabling.mutate(undefined, { onSettled });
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
    isAutomationOn: workflowQuery.data.state === "active",
    dispatchRuns: boardQuery.data.runs.filter(isDispatchRun).slice(0, DISPATCH_RUN_COUNT),
    isEnabling: enabling.isPending,
    enableError: enabling.error,
    enable,
    isDisabling: disabling.isPending,
    disableError: disabling.error,
    disable,
  };
}
