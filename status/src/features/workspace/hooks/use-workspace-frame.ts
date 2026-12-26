import type { UseQueryResult } from "@tanstack/react-query";

import { useGetWorkspaces } from "@/features/workspace/hooks/use-get-workspaces";
import type { Workspace } from "@/types/workspace";

/** 주소가 가리키는 작업 공간입니다. 목록에 없으면 missing 이에요. */
export type WorkspaceFrameView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "missing" }
  | { readonly status: "success"; readonly workspace: Workspace };

export function useWorkspaceFrame(workspaceName: string): WorkspaceFrameView {
  const workspacesQuery: UseQueryResult<readonly Workspace[], Error> = useGetWorkspaces();
  if (workspacesQuery.isPending) {
    return { status: "pending" };
  }
  if (workspacesQuery.isLoadingError) {
    return { status: "error", error: workspacesQuery.error };
  }
  const workspace: Workspace | null = workspacesQuery.data.find((found: Workspace): boolean => found.name === workspaceName) ?? null;
  return workspace === null ? { status: "missing" } : { status: "success", workspace: workspace };
}
