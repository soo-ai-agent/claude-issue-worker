import { useGetChanges } from "@/features/workspace/hooks/use-get-changes";
import { useGetRepository } from "@/features/workspace/hooks/use-get-repository";
import { useGetSettings } from "@/features/workspace/hooks/use-get-settings";
import { countAdditions, countDeletions } from "@/features/workspace/utils/patch";
import type { ChangedFile } from "@/types/changed-file";
import type { Workspace } from "@/types/workspace";

export type WorkspaceChangesView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "no-branch" }
  | {
    readonly status: "success";
    readonly base: string;
    readonly files: readonly ChangedFile[];
    readonly additions: number;
    readonly deletions: number;
  };

export function useWorkspaceChanges(workspace: Workspace): WorkspaceChangesView {
  const repositoryQuery = useGetRepository();
  const settingsQuery = useGetSettings();
  const baseBranch = repositoryQuery.data === undefined || settingsQuery.isPending
    ? null
    : settingsQuery.data?.values.CLAUDE_BASE_BRANCH || repositoryQuery.data.default_branch;
  const changesQuery = useGetChanges(baseBranch, workspace.branch);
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
  return { status: "success", base: baseBranch, files: changesQuery.data, additions: countAdditions(changesQuery.data), deletions: countDeletions(changesQuery.data) };
}
