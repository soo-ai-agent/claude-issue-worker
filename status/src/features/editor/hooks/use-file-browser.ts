import { useSearchParams } from "react-router-dom";

import { findIssueNumber } from "@/config/dashboard";
import { useGetRepository } from "@/features/editor/hooks/use-get-repository";
export type FileBrowserView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | {
      status: "success";
      defaultBranch: string;
      branch: string;
      isDefault: boolean;
      issueNumber: number | null;
    };

export function useFileBrowser(): FileBrowserView {
  const [searchParams] = useSearchParams();
  const repositoryQuery = useGetRepository();
  if (repositoryQuery.isPending) {
    return { status: "pending" };
  }
  if (repositoryQuery.isLoadingError) {
    return { status: "error", error: repositoryQuery.error };
  }
  const branch = searchParams.get("branch") ?? repositoryQuery.data.default_branch;
  return {
    status: "success",
    defaultBranch: repositoryQuery.data.default_branch,
    branch,
    isDefault: branch === repositoryQuery.data.default_branch,
    issueNumber: findIssueNumber(branch),
  };
}
