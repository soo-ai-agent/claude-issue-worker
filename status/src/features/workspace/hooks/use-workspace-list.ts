import {
  type ChangeWorkspaces,
  useChangeWorkspaces,
} from "@/features/workspace/hooks/use-change-workspaces";
import { useGetRepository } from "@/features/workspace/hooks/use-get-repository";
import { useGetSettings } from "@/features/workspace/hooks/use-get-settings";
import { useGetWorkspaces } from "@/features/workspace/hooks/use-get-workspaces";
import type { Workspace } from "@/types/workspace";

export type WorkspaceListView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | {
      status: "success";
      workspaces: Workspace[];
      defaultBranch: string;
      baseBranch: string;
      change: ChangeWorkspaces;
    };

export function useWorkspaceList(): WorkspaceListView {
  const workspacesQuery = useGetWorkspaces();
  const repositoryQuery = useGetRepository();
  const settingsQuery = useGetSettings();
  const change = useChangeWorkspaces();
  if (workspacesQuery.isPending || repositoryQuery.isPending || settingsQuery.isPending) {
    return { status: "pending" };
  }
  if (workspacesQuery.isLoadingError) {
    return { status: "error", error: workspacesQuery.error };
  }
  if (repositoryQuery.isLoadingError) {
    return { status: "error", error: repositoryQuery.error };
  }
  return {
    status: "success",
    workspaces: workspacesQuery.data,
    defaultBranch: repositoryQuery.data.default_branch,
    baseBranch:
      settingsQuery.data?.values.CLAUDE_BASE_BRANCH || repositoryQuery.data.default_branch,
    change,
  };
}
