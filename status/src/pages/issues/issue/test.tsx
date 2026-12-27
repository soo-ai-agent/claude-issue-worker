// 이슈의 「테스트」 탭. 테스터가 남긴 결과와, 테스터가 올린 커밋으로 가는 링크를 보여 준다
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { getIssuePath } from "@/config/paths";
import { CommentList } from "@/features/dashboard/components/comment-list";
import styles from "@/features/dashboard/components/issue/issue-test.module.css";
import { getIssueTestRuns, getPullRequestNumbers } from "@/features/dashboard/utils/stage";
import { isTesterCommit } from "@/features/dashboard/utils/work-rounds";
import { issueDetailOptions } from "@/lib/github/issue";
import { isTestComment } from "@/utils/comment-kind";

export function IssueTestRoute() {
  const issueNumber = Number(useParams().issueNumber);
  const { data: detail } = useQuery(issueDetailOptions(issueNumber));
  // 받는 중과 실패는 탭을 감싼 IssueLayout 이 그린다
  if (detail === undefined) {
    return null;
  }
  const isClosed = detail.issue.state === "closed";
  const prNumbers = getPullRequestNumbers(detail.pullRequest);
  const testRuns = getIssueTestRuns(detail.runs, detail.issue.number, prNumbers);
  const testerCommits = detail.commits.filter((commit) => isTesterCommit(commit, testRuns));
  return (
    <>
      <Section
        card={false}
        divided
        title="테스트 결과"
        hideTitle
        description="테스터가 완료 기준마다 확인한 결과예요."
      >
        <CommentList
          comments={detail.pullRequestComments.filter(isTestComment)}
          emptyTitle={isClosed ? "테스트 기록 없이 닫힌 이슈예요." : "아직 테스트 결과가 없어요."}
          emptyDescription={
            isClosed
              ? "테스트 단계에 오기 전에 닫히거나 병합됐어요."
              : "일꾼이 PR 을 올리면 테스터가 결과를 남겨요."
          }
        />
      </Section>
      {testerCommits.length > 0 && (
        <p className={styles.more}>
          테스터가 올린 커밋 <span className="data">{testerCommits.length}</span>개는{" "}
          <Link to={getIssuePath(issueNumber, `commits/${testerCommits[0].sha}`)}>
            커밋 탭에서 보기
          </Link>
        </p>
      )}
    </>
  );
}
