import { useGetWorkspaces } from "@/features/workspace/hooks/use-get-workspaces";
import type { Workspace } from "@/types/workspace";

export type WorkspaceFrameView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "missing" }
  | { readonly status: "success"; readonly workspace: Workspace };

export function useWorkspaceFrame(workspaceName: string): WorkspaceFrameView {
  const workspacesQuery = useGetWorkspaces();
  if (workspacesQuery.isPending) {
    return { status: "pending" };
  }
  if (workspacesQuery.isLoadingError) {
    return { status: "error", error: workspacesQuery.error };
  }
  const workspace = workspacesQuery.data.find((found) => found.name === workspaceName) ?? null;
  return workspace === null ? { status: "missing" } : { status: "success", workspace: workspace };
}
