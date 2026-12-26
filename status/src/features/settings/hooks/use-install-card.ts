import type { UseQueryResult } from "@tanstack/react-query";

import { useGetInstallCheck } from "@/features/settings/hooks/use-get-install-check";
import { countUnready, type WorkflowCheck, workflowChecksOf } from "@/features/settings/utils/install-workflows";
import type { InstallCheck } from "@/lib/github/setup";

export type InstallCardView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly check: InstallCheck;
    readonly workflows: readonly WorkflowCheck[];
    // 꼭 필요한 워크플로 가운데 없거나 꺼진 수
    readonly unreadyCount: number;
    readonly recheck: () => void;
  };

/** 엔진이 돌려면 작업 저장소에 있어야 하는 것들을 점검한 결과입니다. */
export function useInstallCard(): InstallCardView {
  const installQuery: UseQueryResult<InstallCheck, Error> = useGetInstallCheck();

  function recheck(): void {
    void installQuery.refetch();
  }

  // 아직 받는 중이다
  if (installQuery.isPending) {
    return { status: "pending" };
  }
  // 한 번도 받지 못하고 실패했다
  if (installQuery.isLoadingError) {
    return { status: "error", error: installQuery.error };
  }
  const workflows: WorkflowCheck[] = workflowChecksOf(installQuery.data.workflows);
  return { status: "success", check: installQuery.data, workflows: workflows, unreadyCount: countUnready(workflows), recheck: recheck };
}
