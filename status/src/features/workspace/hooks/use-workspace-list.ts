import type { UseQueryResult } from "@tanstack/react-query";

import { type ChangeWorkspaces, useChangeWorkspaces } from "@/features/workspace/hooks/use-change-workspaces";
import { useGetRepository } from "@/features/workspace/hooks/use-get-repository";
import { useGetSettings } from "@/features/workspace/hooks/use-get-settings";
import { useGetWorkspaces } from "@/features/workspace/hooks/use-get-workspaces";
import type { SettingsFile } from "@/lib/github/settings";
import type { Repository } from "@/types/github/repository";
import type { Workspace } from "@/types/workspace";

export type WorkspaceListView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly workspaces: readonly Workspace[];
    readonly defaultBranch: string;
    readonly baseBranch: string;
    readonly change: ChangeWorkspaces;
  };

export function useWorkspaceList(): WorkspaceListView {
  const workspacesQuery: UseQueryResult<readonly Workspace[], Error> = useGetWorkspaces();
  const repositoryQuery: UseQueryResult<Repository, Error> = useGetRepository();
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const change: ChangeWorkspaces = useChangeWorkspaces();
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
    baseBranch: settingsQuery.data?.values.CLAUDE_BASE_BRANCH || repositoryQuery.data.default_branch,
    change: change,
  };
}
