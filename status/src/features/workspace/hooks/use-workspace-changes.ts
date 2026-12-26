import type { UseQueryResult } from "@tanstack/react-query";

import { useGetChanges } from "@/features/workspace/hooks/use-get-changes";
import { useGetRepository } from "@/features/workspace/hooks/use-get-repository";
import { useGetSettings } from "@/features/workspace/hooks/use-get-settings";
import { additionsOf, deletionsOf } from "@/features/workspace/utils/patch";
import type { SettingsFile } from "@/lib/github/settings";
import type { Repository } from "@/types/github/repository";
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
  const repositoryQuery: UseQueryResult<Repository, Error> = useGetRepository();
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const base: string | null = repositoryQuery.data === undefined || settingsQuery.isPending
    ? null
    : settingsQuery.data?.values.CLAUDE_BASE_BRANCH || repositoryQuery.data.default_branch;
  const changesQuery: UseQueryResult<readonly ChangedFile[] | null, Error> = useGetChanges(base, workspace.branch);
  if (repositoryQuery.isLoadingError) {
    return { status: "error", error: repositoryQuery.error };
  }
  if (changesQuery.isLoadingError) {
    return { status: "error", error: changesQuery.error };
  }
  if (base === null || changesQuery.isPending) {
    return { status: "pending" };
  }
  if (changesQuery.data === null) {
    return { status: "no-branch" };
  }
  return { status: "success", base: base, files: changesQuery.data, additions: additionsOf(changesQuery.data), deletions: deletionsOf(changesQuery.data) };
}
