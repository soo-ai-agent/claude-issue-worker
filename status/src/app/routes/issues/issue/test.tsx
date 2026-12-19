import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { CommentList } from "@/features/dashboard/components/comment-list";
import { CommitItem } from "@/features/dashboard/components/commit-item";
import { DetailSection } from "@/features/dashboard/components/detail-section";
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
      <DetailSection
        title="테스트 결과"
        description="테스터가 완료 기준마다 확인한 결과예요. 실패하면 일꾼이 고친 뒤 다시 테스트해요."
      >
        <CommentList
          comments={detail.pullRequestComments.filter(isTestComment)}
          emptyText="아직 테스트 결과가 없어요."
          emptyNext="일꾼이 PR 을 올리면 테스터가 테스트를 쓰고 돌려 결과를 남겨요."
        />
      </DetailSection>
      {testerCommits.length > 0
        ? (
          <DetailSection title="테스터가 올린 커밋" description="눌러서 펼치면 커밋이 바꾼 파일을 볼 수 있어요.">
            {testerCommits.map((commit: Commit) => <CommitItem key={commit.sha} commit={commit} />)}
          </DetailSection>
        )
        : null}
    </>
  );
}
