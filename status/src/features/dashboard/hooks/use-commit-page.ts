import { useGetCommitFiles } from "@/features/dashboard/hooks/use-get-commit-files";
import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import {
  getBodyWithoutTask,
  isBigCommit,
  getCommitsAround,
  getCommitSubject,
  countChangedLines,
  findTaskNumberText,
  getCommitTypeLabel,
} from "@/features/dashboard/utils/commits";
import type { IssueDetail } from "@/types/issue-detail";
import type { Commit } from "@/types/github/commit";
import type { CommitFile } from "@/types/github/commit-file";

export interface CommitFilesView {
  isPending: boolean;
  error: Error | null;
  files: CommitFile[] | null;
  additions: number;
  deletions: number;
  isBig: boolean;
}

export interface LoadedCommitView {
  status: "success";
  detail: IssueDetail;
  commit: Commit;
  order: number;
  subject: string;
  typeLabel: string;
  task: string | null;
  body: string;
  previous: Commit | null;
  next: Commit | null;
  changes: CommitFilesView;
}

export type CommitPageView = { status: "pending" } | LoadedCommitView;

export function useCommitPage(issueNumber: number, sha: string): CommitPageView {
  const detailQuery = useGetIssueDetail(issueNumber);
  const filesQuery = useGetCommitFiles(sha);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const commit = detailQuery.data.commits.find((candidate) => candidate.sha === sha) ?? null;
  if (commit === null) {
    return { status: "pending" };
  }
  const subject = getCommitSubject(commit);
  const neighbors = getCommitsAround(detailQuery.data.commits, sha);
  const files = filesQuery.data ?? null;
  return {
    status: "success",
    detail: detailQuery.data,
    commit,
    order: detailQuery.data.commits.indexOf(commit) + 1,
    subject,
    typeLabel: getCommitTypeLabel(subject),
    task: findTaskNumberText(commit.commit.message),
    body: getBodyWithoutTask(commit.commit.message),
    previous: neighbors.previous ?? null,
    next: neighbors.next ?? null,
    changes: {
      isPending: filesQuery.isPending,
      error: filesQuery.isError ? filesQuery.error : null,
      files,
      additions: files === null ? 0 : countChangedLines(files, "additions"),
      deletions: files === null ? 0 : countChangedLines(files, "deletions"),
      isBig: files !== null && isBigCommit(files),
    },
  };
}
