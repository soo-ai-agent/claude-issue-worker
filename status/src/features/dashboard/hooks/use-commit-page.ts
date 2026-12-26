import type { UseQueryResult } from "@tanstack/react-query";

import { useGetCommitFiles } from "@/features/dashboard/hooks/use-get-commit-files";
import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { getBodyWithoutTask, isBigCommit, getCommitsAround, getCommitSubject, countChangedLines, findTaskNumberText, getCommitTypeLabel } from "@/features/dashboard/utils/commits";
import type { IssueDetail } from "@/types/issue-detail";
import type { Commit } from "@/types/github/commit";
import type { CommitFile } from "@/types/github/commit-file";

export interface CommitFilesView {
  readonly isPending: boolean;
  readonly error: Error | null;
  readonly files: readonly CommitFile[] | null;
  readonly additions: number;
  readonly deletions: number;
  readonly isBig: boolean;
}

export interface LoadedCommitView {
  readonly status: "success";
  readonly detail: IssueDetail;
  readonly commit: Commit;
  readonly order: number;
  readonly subject: string;
  readonly typeLabel: string;
  readonly task: string | null;
  readonly body: string;
  readonly previous: Commit | null;
  readonly next: Commit | null;
  readonly changes: CommitFilesView;
}

export type CommitPageView = { readonly status: "pending" } | LoadedCommitView;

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
  const subject: string = getCommitSubject(commit);
  const neighbors: { previous?: Commit; next?: Commit } = getCommitsAround(detailQuery.data.commits, sha);
  const files: readonly CommitFile[] | null = filesQuery.data ?? null;
  return {
    status: "success",
    detail: detailQuery.data,
    commit: commit,
    order: detailQuery.data.commits.indexOf(commit) + 1,
    subject: subject,
    typeLabel: getCommitTypeLabel(subject),
    task: findTaskNumberText(commit.commit.message),
    body: getBodyWithoutTask(commit.commit.message),
    previous: neighbors.previous ?? null,
    next: neighbors.next ?? null,
    changes: {
      isPending: filesQuery.isPending,
      error: filesQuery.isError ? filesQuery.error : null,
      files: files,
      additions: files === null ? 0 : countChangedLines(files, "additions"),
      deletions: files === null ? 0 : countChangedLines(files, "deletions"),
      isBig: files !== null && isBigCommit(files),
    },
  };
}
