import type { UseQueryResult } from "@tanstack/react-query";

import { useGetRepository } from "@/features/settings/hooks/use-get-repository";
import type { Repository } from "@/types/github/repository";

export type ProjectSettingsView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly defaultBranch: string };

/** 브랜치 칸의 기본값으로 보여 줄 작업 저장소의 기본 브랜치입니다. */
export function useProjectSettings(): ProjectSettingsView {
  const repositoryQuery: UseQueryResult<Repository, Error> = useGetRepository();
  // 아직 받는 중이다
  if (repositoryQuery.isPending) {
    return { status: "pending" };
  }
  // 한 번도 받지 못하고 실패했다
  if (repositoryQuery.isLoadingError) {
    return { status: "error", error: repositoryQuery.error };
  }
  return { status: "success", defaultBranch: repositoryQuery.data.default_branch };
}
