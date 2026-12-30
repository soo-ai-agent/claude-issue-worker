// 이슈의 「테스트」 탭. 테스터가 남긴 결과와, 테스터가 올린 커밋과 화면 캡처로 가는 링크를 보여 준다
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { getIssuePath, TESTS_PATH } from "@/config/paths";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import { CommentList } from "@/features/dashboard/components/comment-list";
import styles from "@/features/dashboard/components/issue/issue-test.module.css";
import { getIssueTestRuns, getPullRequestNumbers } from "@/features/dashboard/utils/stage";
import { isTesterCommit } from "@/features/dashboard/utils/work-rounds";
import type { FailedTest } from "@/features/tests/types";
import { readFailedTests } from "@/features/tests/utils/test-report";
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
  const testComments = detail.pullRequestComments.filter(isTestComment);
  // 멈춘 까닭은 마지막 결과에 있어서, 그것만 펼치고 앞선 결과는 접어 둔다
  const newestFirst = testComments.toReversed();
  // 마지막 결과 하나. 아직 결과가 없으면 빈 목록이다
  const latestComments = newestFirst.slice(0, 1);
  const earlierComments = newestFirst.slice(1);
  const failedTests = latestComments.flatMap((comment) => readFailedTests(comment.body));
  // 「E2E 테스트」는 최근 테스트 실행에 든 PR 만 보여 준다. 실행이 없는 PR 로 보내면 다른 PR 이 열린다
  const prNumber = detail.pullRequest?.number;
  const canOpenTests = prNumber !== undefined && testRuns.length > 0;
  return (
    <>
      <Section
        card={false}
        divided
        title="테스트 결과"
        hideTitle
        description="테스터가 완료 기준마다 확인한 결과예요."
      >
        <div className={styles.results}>
          <FailedTests tests={failedTests} />
          <CommentList
            comments={latestComments}
            emptyTitle={isClosed ? "테스트 기록 없이 닫힌 이슈예요." : "아직 테스트 결과가 없어요."}
            emptyDescription={
              isClosed
                ? "테스트 단계에 오기 전에 닫히거나 병합됐어요."
                : "일꾼이 PR 을 올리면 테스터가 결과를 남겨요."
            }
          />
          {earlierComments.length > 0 && (
            <details className={styles.earlier}>
              <summary>
                앞선 테스트 결과 <span className="data">{earlierComments.length}</span>개
              </summary>
              {earlierComments.map((comment) => (
                <CommentCard key={comment.html_url} comment={comment} />
              ))}
            </details>
          )}
        </div>
      </Section>
      {testerCommits.length > 0 && (
        <p className={styles.more}>
          테스터가 올린 커밋 <span className="data">{testerCommits.length}</span>개는{" "}
          <Link to={getIssuePath(issueNumber, `commits/${testerCommits[0].sha}`)}>
            커밋 탭에서 보기
          </Link>
        </p>
      )}
      {canOpenTests && (
        <p className={styles.more}>
          E2E 테스트에서 <Link to={`${TESTS_PATH}/captures?pr=${prNumber}`}>화면 캡처 보기</Link>
          {testComments.length > 0 && (
            <>
              {" · "}
              <Link to={`${TESTS_PATH}/reports?pr=${prNumber}`}>검사 명령 출력 보기</Link>
            </>
          )}
        </p>
      )}
    </>
  );
}

// 가장 최근 결과에서 통과하지 못한 테스트의 이름과, 기대한 것과 실제로 나온 것
function FailedTests({ tests }: { tests: FailedTest[] }) {
  if (tests.length === 0) {
    return null;
  }
  return (
    <Section title={`실패한 테스트 ${tests.length}개`} headingLevel={4}>
      <ul className={styles.failedTests}>
        {tests.map((test, index) => (
          <li key={index}>
            <strong>{test.name}</strong>
            {test.why !== "" && <p>{test.why}</p>}
          </li>
        ))}
      </ul>
    </Section>
  );
}
