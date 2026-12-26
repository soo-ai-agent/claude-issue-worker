import type { UseQueryResult } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { issueNumberOfBranch } from "@/config/dashboard";
import { useGetRepository } from "@/features/editor/hooks/use-get-repository";
import type { Repository } from "@/types/github/repository";

export type FileBrowserView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly defaultBranch: string;
    // 지금 보는 브랜치. 주소에 없으면 기본 브랜치
    readonly branch: string;
    readonly isDefault: boolean;
    // 이슈의 작업 브랜치(claude/issue-N)면 그 번호. 아니면 null
    readonly issueNumber: number | null;
  };

export function useFileBrowser(): FileBrowserView {
  const [searchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const repositoryQuery: UseQueryResult<Repository, Error> = useGetRepository();
  if (repositoryQuery.isPending) {
    return { status: "pending" };
  }
  if (repositoryQuery.isLoadingError) {
    return { status: "error", error: repositoryQuery.error };
  }
  const branch: string = searchParams.get("branch") ?? repositoryQuery.data.default_branch;
  return {
    status: "success",
    defaultBranch: repositoryQuery.data.default_branch,
    branch: branch,
    isDefault: branch === repositoryQuery.data.default_branch,
    issueNumber: issueNumberOfBranch(branch),
  };
}
