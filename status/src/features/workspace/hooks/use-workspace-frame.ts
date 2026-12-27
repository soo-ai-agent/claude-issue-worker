import { workspacesOptions } from "@/lib/github/workspace";
import { useQuery } from "@tanstack/react-query";
import type { Workspace } from "@/types/shared";

export type WorkspaceFrameView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "missing" }
  | { status: "success"; workspace: Workspace };

export function useWorkspaceFrame(workspaceName: string): WorkspaceFrameView {
  const workspacesQuery = useQuery(workspacesOptions());
  if (workspacesQuery.isPending) {
    return { status: "pending" };
  }
  if (workspacesQuery.isLoadingError) {
    return { status: "error", error: workspacesQuery.error };
  }
  const workspace = workspacesQuery.data.find((found) => found.name === workspaceName) ?? null;
  return workspace === null ? { status: "missing" } : { status: "success", workspace };
}
