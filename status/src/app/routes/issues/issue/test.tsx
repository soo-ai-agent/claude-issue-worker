import type { JSX } from "react";
import { Link, useOutletContext } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { issuePath } from "@/config/dashboard";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { pullRequestNumbers, testRunsOfIssue } from "@/features/dashboard/utils/stage";
import { isTestComment, isTesterCommit } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";
import type { Commit, WorkflowRun } from "@/types/github";
import styles from "@styles/app/routes/issues/issue/test.module.css";

export function IssueTestRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const isClosed: boolean = detail.issue.state === "closed";
  const testRuns: WorkflowRun[] = testRunsOfIssue(
    detail.runs, detail.issue.number, pullRequestNumbers(detail.pullRequest),
  );
  const testerCommits: Commit[] = detail.commits.filter((commit: Commit) => isTesterCommit(commit, testRuns));
  return (
    <>
      <Section
        card={false}
        divided
        title="테스트 결과"
        hideTitle
        description="테스터가 완료 기준마다 확인한 결과예요. 실패하면 일꾼이 고친 뒤 다시 테스트해요."
      >
        <CommentList
          comments={detail.pullRequestComments.filter(isTestComment)}
          emptyTitle={isClosed ? "테스트 기록 없이 닫힌 이슈예요." : "아직 테스트 결과가 없어요."}
          emptyDescription={isClosed
            ? "테스트 단계에 오기 전에 닫히거나 병합됐어요."
            : "일꾼이 PR 을 올리면 테스터가 테스트를 쓰고 돌려 결과를 남겨요."}
        />
      </Section>
      {/* 테스터가 올린 커밋의 내용은 커밋 탭이 보여 준다. 여기서는 몇 개인지와 가는 길만 둔다 */}
      {testerCommits.length > 0
        ? (
          <p className={styles.more}>
            테스터가 올린 커밋 <span className="data">{testerCommits.length}</span>개는{" "}
            <Link to={issuePath(detail.issue.number, `commits/${testerCommits[0].sha}`)}>커밋 탭에서 보기</Link>
          </p>
        )
        : null}
    </>
  );
}
