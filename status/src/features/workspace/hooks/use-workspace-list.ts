import { workspacesOptions } from "@/lib/github/workspace";
import { settingsFileOptions } from "@/lib/github/settings";
import { repositoryOptions } from "@/lib/github/repository";
import { useQuery } from "@tanstack/react-query";
import {
  type ChangeWorkspaces,
  useChangeWorkspaces,
} from "@/features/workspace/hooks/use-change-workspaces";
import type { Workspace } from "@/types/shared";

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
  const workspacesQuery = useQuery(workspacesOptions());
  const repositoryQuery = useQuery(repositoryOptions());
  const settingsQuery = useQuery(settingsFileOptions());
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
