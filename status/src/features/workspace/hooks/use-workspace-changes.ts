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
  // 작업 공간 브랜치가 아직 없다(첫 요청 전)
  | { readonly status: "no-branch" }
  | {
    readonly status: "success";
    // 견준 기준 브랜치
    readonly base: string;
    readonly files: readonly ChangedFile[];
    readonly additions: number;
    readonly deletions: number;
  };

export function useWorkspaceChanges(workspace: Workspace): WorkspaceChangesView {
  const repositoryQuery: UseQueryResult<Repository, Error> = useGetRepository();
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  // 기준 브랜치는 설정 파일의 값, 없으면 저장소 기본 브랜치다. 둘을 알아야 견줄 수 있어 그때까지 바뀐 파일을 읽지 않는다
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
