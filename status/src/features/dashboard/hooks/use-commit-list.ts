import { useQueryClient } from "@tanstack/react-query";

import { useGetCommitFiles } from "@/features/dashboard/hooks/use-get-commit-files";
import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import type { CommitEntryView } from "@/features/dashboard/types/commit-entry-view";
import type { CommitGroupView } from "@/features/dashboard/types/commit-group-view";
import { type CommitEntry, groupCommits, isBigCommit, getCommitSubject, findTaskNumberText } from "@/features/dashboard/utils/commits";
import { commitFilesOptions } from "@/lib/github/issue";
export type CommitListView =
  | { readonly status: "pending" }
  | {
    readonly status: "success";
    readonly commitCount: number;
    readonly currentOrder: number;
    readonly groups: readonly CommitGroupView[];
  };

export function useCommitList(issueNumber: number, currentSha: string | null): CommitListView {
  const queryClient = useQueryClient();
  const detailQuery = useGetIssueDetail(issueNumber);
  // 고른 커밋의 파일이 도착했을 때 목록도 다시 그리려고, 결과를 쓰지 않고 구독만 한다
  useGetCommitFiles(currentSha ?? "");
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }

  function makeEntryView(entry: CommitEntry): CommitEntryView {
    const files = queryClient.getQueryData(commitFilesOptions(entry.commit.sha).queryKey);
    return {
      commit: entry.commit,
      order: entry.order,
      subject: getCommitSubject(entry.commit),
      taskNumberText: findTaskNumberText(entry.commit.commit.message),
      isBig: files !== undefined && isBigCommit(files),
    };
  }

  return {
    status: "success",
    commitCount: detailQuery.data.commits.length,
    currentOrder: detailQuery.data.commits.findIndex((commit) => commit.sha === currentSha) + 1,
    groups: groupCommits(detailQuery.data.commits).map((group): CommitGroupView => ({
      label: group.label,
      entries: group.entries.map(makeEntryView),
    })),
  };
}
