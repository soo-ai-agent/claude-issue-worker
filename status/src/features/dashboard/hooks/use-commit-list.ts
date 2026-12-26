import { type QueryClient, type UseQueryResult, useQueryClient } from "@tanstack/react-query";

import { useGetCommitFiles } from "@/features/dashboard/hooks/use-get-commit-files";
import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import type { CommitEntryView } from "@/features/dashboard/types/commit-entry-view";
import type { CommitGroupView } from "@/features/dashboard/types/commit-group-view";
import { type CommitEntry, type CommitGroup, groupCommits, isBigCommit, subjectOfCommit, taskOfCommit } from "@/features/dashboard/utils/commits";
import { commitFilesOptions } from "@/lib/github/issue";
import type { IssueDetail } from "@/types/issue-detail";
import type { Commit } from "@/types/github/commit";
import type { CommitFile } from "@/types/github/commit-file";

// 불러오는 중과 실패는 이슈 틀(IssueFrame)이 그린다. 탭은 다 읽은 뒤에만 그려진다
export type CommitListView =
  | { readonly status: "pending" }
  | {
    readonly status: "success";
    readonly commitCount: number;
    // 지금 고른 커밋이 몇 번째인지. 고른 커밋이 이 이슈의 것이 아니면 0
    readonly currentOrder: number;
    readonly groups: readonly CommitGroupView[];
  };

/** 종류별로 묶은 커밋 목록입니다. currentSha 는 지금 고른 커밋이고, 없으면 null 이에요. */
export function useCommitList(issueNumber: number, currentSha: string | null): CommitListView {
  const queryClient: QueryClient = useQueryClient();
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  // 값은 쓰지 않는다. 고른 커밋의 파일이 도착했을 때 목록의 「변경이 커요」가 함께 다시 그려지게 구독만 한다
  useGetCommitFiles(currentSha ?? "");
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }

  function entryView(entry: CommitEntry): CommitEntryView {
    // 이미 읽은 파일로만 판정한다. 목록 때문에 커밋마다 요청을 새로 보내지 않는다
    const files: readonly CommitFile[] | undefined = queryClient.getQueryData(commitFilesOptions(entry.commit.sha).queryKey);
    return {
      commit: entry.commit,
      order: entry.order,
      subject: subjectOfCommit(entry.commit),
      task: taskOfCommit(entry.commit.commit.message),
      isBig: files !== undefined && isBigCommit(files),
    };
  }

  return {
    status: "success",
    commitCount: detailQuery.data.commits.length,
    currentOrder: detailQuery.data.commits.findIndex((commit: Commit): boolean => commit.sha === currentSha) + 1,
    groups: groupCommits(detailQuery.data.commits).map((group: CommitGroup): CommitGroupView => ({ label: group.label, entries: group.entries.map(entryView) })),
  };
}
