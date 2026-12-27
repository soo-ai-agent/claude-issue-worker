import { settingsFileOptions } from "@/lib/github/settings";
import { repositoryOptions } from "@/lib/github/repository";
import { changesOptions } from "@/lib/github/workspace";
import { useQuery } from "@tanstack/react-query";
import { countAdditions, countDeletions } from "@/features/workspace/utils/patch";
import type { ChangedFile, Workspace } from "@/types/shared";

export type WorkspaceChangesView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "no-branch" }
  | {
      status: "success";
      base: string;
      files: ChangedFile[];
      additions: number;
      deletions: number;
    };

export function useWorkspaceChanges(workspace: Workspace): WorkspaceChangesView {
  const repositoryQuery = useQuery(repositoryOptions());
  const settingsQuery = useQuery(settingsFileOptions());
  const baseBranch =
    repositoryQuery.data === undefined || settingsQuery.isPending
      ? null
      : settingsQuery.data?.values.CLAUDE_BASE_BRANCH || repositoryQuery.data.default_branch;
  const changesQuery = useQuery(changesOptions(baseBranch, workspace.branch));
  if (repositoryQuery.isLoadingError) {
    return { status: "error", error: repositoryQuery.error };
  }
  if (changesQuery.isLoadingError) {
    return { status: "error", error: changesQuery.error };
  }
  if (baseBranch === null || changesQuery.isPending) {
    return { status: "pending" };
  }
  if (changesQuery.data === null) {
    return { status: "no-branch" };
  }
  return {
    status: "success",
    base: baseBranch,
    files: changesQuery.data,
    additions: countAdditions(changesQuery.data),
    deletions: countDeletions(changesQuery.data),
  };
}
