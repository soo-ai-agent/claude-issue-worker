import type { UseQueryResult } from "@tanstack/react-query";

import { useGetInstallCheck } from "@/features/settings/hooks/use-get-install-check";
import { countUnready, type WorkflowCheck, makeWorkflowChecks } from "@/features/settings/utils/install-workflows";
import type { InstallCheck } from "@/lib/github/setup";

export type InstallCardView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly check: InstallCheck;
    readonly workflows: readonly WorkflowCheck[];
    readonly unreadyCount: number;
    readonly recheck: () => void;
  };

export function useInstallCard(): InstallCardView {
  const installQuery: UseQueryResult<InstallCheck, Error> = useGetInstallCheck();

  function recheck(): void {
    void installQuery.refetch();
  }

  if (installQuery.isPending) {
    return { status: "pending" };
  }
  if (installQuery.isLoadingError) {
    return { status: "error", error: installQuery.error };
  }
  const workflows: WorkflowCheck[] = makeWorkflowChecks(installQuery.data.workflows);
  return { status: "success", check: installQuery.data, workflows: workflows, unreadyCount: countUnready(workflows), recheck: recheck };
}
