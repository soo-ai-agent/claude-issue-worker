import { installCheckOptions } from "@/lib/github/setup";
import { useQuery } from "@tanstack/react-query";
import {
  countUnready,
  type WorkflowCheck,
  makeWorkflowChecks,
} from "@/features/settings/utils/install-workflows";
import type { InstallCheck } from "@/lib/github/setup";

export type InstallCardView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | {
      status: "success";
      check: InstallCheck;
      workflows: WorkflowCheck[];
      unreadyCount: number;
      recheck: () => void;
    };

export function useInstallCard(): InstallCardView {
  const installQuery = useQuery(installCheckOptions());

  function recheck() {
    void installQuery.refetch();
  }

  if (installQuery.isPending) {
    return { status: "pending" };
  }
  if (installQuery.isLoadingError) {
    return { status: "error", error: installQuery.error };
  }
  const workflows = makeWorkflowChecks(installQuery.data.workflows);
  return {
    status: "success",
    check: installQuery.data,
    workflows,
    unreadyCount: countUnready(workflows),
    recheck,
  };
}
