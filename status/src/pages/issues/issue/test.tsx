import type { JSX } from "react";
import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { Link, useOutletContext } from "react-router";

import { Section } from "@/components/ui/section";
import { getIssuePath, TESTS_PATH } from "@/config/paths";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import { CommentList } from "@/features/dashboard/components/comment-list";
import styles from "@/features/dashboard/components/issue/issue-test.module.css";
import { getIssueTestRuns, getPullRequestNumbers } from "@/features/dashboard/utils/issue-runs";
import { isTesterCommit } from "@/features/dashboard/utils/work-rounds";
import { FailedTests } from "@/features/tests/components/failed-tests";
import type { IssueDetail } from "@/types/issue-detail";
import { isTestComment } from "@/utils/comment-kind";
import baseStyles from "@/components/ui/base.module.css";

export function IssueTestRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const isClosed: boolean = detail.issue.state === "closed";
  const prNumbers: number[] = getPullRequestNumbers(detail.pullRequest);
  const testRuns: WorkflowRun[] = getIssueTestRuns(detail.runs, detail.issue.number, prNumbers);
  const testerCommits: Commit[] = detail.commits.filter((commit: Commit): boolean => isTesterCommit(commit, testRuns));
  const testComments: Comment[] = detail.pullRequestComments.filter(isTestComment);
  const newestFirst: Comment[] = testComments.toReversed();
  const latestComments: Comment[] = newestFirst.slice(0, 1);
  const earlierComments: Comment[] = newestFirst.slice(1);
  const prNumber: number | undefined = detail.pullRequest?.number;
  const canOpenTests: boolean = prNumber !== undefined && testRuns.length > 0;
  return (
    <>
      <Section card={false} divided title="테스트 결과" hideTitle description="테스터가 완료 기준마다 확인한 결과예요.">
        <div className={styles.results}>
          {latestComments.map(
            (comment: Comment): JSX.Element => (
              <FailedTests key={comment.html_url} report={comment.body} />
            ),
          )}
          <CommentList
            comments={latestComments}
            emptyTitle={isClosed ? "테스트 기록 없이 닫힌 이슈예요." : "아직 테스트 결과가 없어요."}
            emptyDescription={isClosed ? "테스트 단계에 오기 전에 닫히거나 병합됐어요." : "일꾼이 PR 을 올리면 테스터가 결과를 남겨요."}
          />
          {earlierComments.length > 0 ? (
            <details className={styles.earlier}>
              <summary>
                앞선 테스트 결과 <span className={baseStyles.data}>{earlierComments.length}</span>개
              </summary>
              {earlierComments.map(
                (comment: Comment): JSX.Element => (
                  <CommentCard key={comment.html_url} comment={comment} />
                ),
              )}
            </details>
          ) : (
            <></>
          )}
        </div>
      </Section>
      {testerCommits.length > 0 ? (
        <p className={styles.more}>
          테스터가 올린 커밋 <span className={baseStyles.data}>{testerCommits.length}</span>개는 <Link to={getIssuePath(detail.issue.number, `commits/${testerCommits[0].sha}`)}>커밋 탭에서 보기</Link>
        </p>
      ) : (
        <></>
      )}
      {canOpenTests ? (
        <p className={styles.more}>
          E2E 테스트에서 <Link to={`${TESTS_PATH}/captures?pr=${prNumber}`}>화면 캡처 보기</Link>
          {testComments.length > 0 ? (
            <>
              {" · "}
              <Link to={`${TESTS_PATH}/reports?pr=${prNumber}`}>검사 명령 출력 보기</Link>
            </>
          ) : (
            <></>
          )}
        </p>
      ) : (
        <></>
      )}
    </>
  );
}
