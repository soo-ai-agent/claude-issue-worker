import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { CommentList } from "@/features/dashboard/components/comment-list";
import { CommitItem } from "@/features/dashboard/components/commit-item";
import { pullRequestNumbers, testRunsOfIssue } from "@/features/dashboard/utils/stage";
import { isTestComment, isTesterCommit } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";
import type { Commit, WorkflowRun } from "@/types/github";

export function IssueTestRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const testRuns: WorkflowRun[] = testRunsOfIssue(
    detail.runs, detail.issue.number, pullRequestNumbers(detail.pullRequest),
  );
  const testerCommits: Commit[] = detail.commits.filter((commit: Commit) => isTesterCommit(commit, testRuns));
  return (
    <>
      <CommentList comments={detail.pullRequestComments.filter(isTestComment)} emptyText="아직 테스트 결과가 없어요." />
      {testerCommits.length > 0 ? <h3>테스터가 올린 커밋</h3> : null}
      {testerCommits.map((commit: Commit) => <CommitItem key={commit.sha} commit={commit} />)}
    </>
  );
}
