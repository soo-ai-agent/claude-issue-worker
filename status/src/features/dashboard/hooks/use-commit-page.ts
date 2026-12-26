import type { UseQueryResult } from "@tanstack/react-query";

import { useGetCommitFiles } from "@/features/dashboard/hooks/use-get-commit-files";
import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { bodyTextOfCommit, isBigCommit, neighborsOfCommit, subjectOfCommit, sumOfLines, taskOfCommit, typeLabelOfSubject } from "@/features/dashboard/utils/commits";
import type { IssueDetail } from "@/types/issue-detail";
import type { Commit } from "@/types/github/commit";
import type { CommitFile } from "@/types/github/commit-file";

/** 커밋에서 바뀐 파일을 읽은 결과입니다. 읽는 중이면 files 가 null 이에요. */
export interface CommitFilesView {
  readonly isPending: boolean;
  // 읽지 못했으면 그 오류. 아니면 null
  readonly error: Error | null;
  readonly files: readonly CommitFile[] | null;
  readonly additions: number;
  readonly deletions: number;
  readonly isBig: boolean;
}

// 불러오는 중과 실패는 이슈 틀(IssueFrame)이 그린다. 커밋 탭은 다 읽은 뒤에만 그려진다
export type CommitPageView =
  | { readonly status: "pending" }
  | {
    readonly status: "success";
    readonly detail: IssueDetail;
    readonly commit: Commit;
    // 이슈에서 몇 번째 커밋인지(1부터)
    readonly order: number;
    readonly subject: string;
    readonly typeLabel: string;
    readonly task: string | null;
    readonly body: string;
    readonly previous: Commit | null;
    readonly next: Commit | null;
    readonly files: CommitFilesView;
  };

/** 커밋 한 개의 페이지가 그릴 값입니다. 이슈의 커밋에 없는 번호면 그리지 않아요(pending). */
export function useCommitPage(issueNumber: number, sha: string): CommitPageView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  const filesQuery: UseQueryResult<readonly CommitFile[], Error> = useGetCommitFiles(sha);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const commit: Commit | null = detailQuery.data.commits.find((candidate: Commit): boolean => candidate.sha === sha) ?? null;
  if (commit === null) {
    return { status: "pending" };
  }
  const subject: string = subjectOfCommit(commit);
  const neighbors: { previous?: Commit; next?: Commit } = neighborsOfCommit(detailQuery.data.commits, sha);
  const files: readonly CommitFile[] | null = filesQuery.data ?? null;
  return {
    status: "success",
    detail: detailQuery.data,
    commit: commit,
    order: detailQuery.data.commits.indexOf(commit) + 1,
    subject: subject,
    typeLabel: typeLabelOfSubject(subject),
    task: taskOfCommit(commit.commit.message),
    body: bodyTextOfCommit(commit.commit.message),
    previous: neighbors.previous ?? null,
    next: neighbors.next ?? null,
    files: {
      isPending: filesQuery.isPending,
      error: filesQuery.isError ? filesQuery.error : null,
      files: files,
      additions: files === null ? 0 : sumOfLines(files, "additions"),
      deletions: files === null ? 0 : sumOfLines(files, "deletions"),
      isBig: files !== null && isBigCommit(files),
    },
  };
}
