// 「E2E 테스트 › 결과 보고」 화면. 고른 PR 에 테스터가 남긴 보고 코멘트를 보여 준다
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownView } from "@/components/ui/markdown";
import { REPOSITORY } from "@/config/dashboard";
import { getIssuePath, TESTS_PATH } from "@/config/paths";
import { makeCommentTitle } from "@/features/dashboard/utils/comment-title";
import { makeIssueFinder } from "@/features/logs/utils/base-issue";
import { FailedTests } from "@/features/tests/components/failed-tests";
import { NoTester } from "@/features/tests/components/no-tester";
import { PrPicker } from "@/features/tests/components/pr-picker";
import styles from "@/features/tests/components/tests.module.css";
import { usePickedPr } from "@/features/tests/hooks/use-picked-pr";
import { useTestRows } from "@/features/tests/hooks/use-test-rows";
import { boardOptions } from "@/lib/github/board";
import { testFileOptions, testResultOptions } from "@/lib/github/tests";
import type { Comment } from "@/types/github";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

export function TestReportsRoute() {
  const tests = useTestRows();
  if (tests.status === "pending") {
    return <QueryLoading />;
  }
  if (tests.status === "error") {
    return <QueryErrorNotice error={tests.error} />;
  }
  if (tests.status === "absent") {
    return <NoTester />;
  }
  return <Reports commentsByPr={tests.commentsByPr} />;
}

function Reports({ commentsByPr }: { commentsByPr: Map<number, Comment[]> }) {
  const prs = getReportedPrs(commentsByPr);
  const { picked, missing, pick } = usePickedPr(prs);
  const boardQuery = useQuery(boardOptions());
  // 열린 PR 만 어느 이슈의 것인지 안다. 병합되거나 닫힌 PR 은 PR 번호만 보인다
  const findIssueOfPull = makeIssueFinder(boardQuery.data?.pullRequests ?? []);
  const options = prs.map((pr) => ({ pr, issue: findIssueOfPull(pr) }));
  const testLink = (
    <Link className="button" to={TESTS_PATH}>
      PR 테스트하러 가기
    </Link>
  );

  if (missing !== null) {
    return (
      <div className={styles.page}>
        <PrPicker options={options} picked={null} onPick={pick} />
        <EmptyState
          title={`PR #${missing} 의 결과 보고가 아직 없어요.`}
          description="최근에 테스트한 PR 의 보고만 여기에 나와요. 다른 PR 은 위에서 골라 주세요."
          action={testLink}
        />
      </div>
    );
  }
  if (picked === null) {
    return <EmptyState title="아직 테스터가 남긴 결과 보고가 없어요." action={testLink} />;
  }
  const comments = commentsByPr.get(picked) ?? [];
  // 마지막 보고만 펼치고 앞선 보고는 접어 둔다. 이슈의 테스트 탭과 같은 모양이다
  const [latest, ...earlier] = comments.toReversed();
  const issue = findIssueOfPull(picked);

  return (
    <div className={styles.page}>
      <PrPicker options={options} picked={picked} onPick={pick} />
      <p className={styles.muted}>
        {issue !== null && (
          <>
            <Link to={getIssuePath(issue, "test")}>이슈 #{issue}</Link>
            {" · "}
          </>
        )}
        <a
          href={`https://github.com/${REPOSITORY}/pull/${picked}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub 에서 PR 보기(새 탭)
        </a>
      </p>
      <CommandLog pr={picked} />
      {latest !== undefined && (
        <>
          <FailedTests report={latest.body} />
          <ReportCard comment={latest} />
        </>
      )}
      {earlier.length > 0 && (
        <details className={styles.earlier}>
          <summary>
            앞선 보고 <span className="data">{earlier.length}</span>개
          </summary>
          <ul className={styles.list}>
            {earlier.map((comment) => (
              <li key={comment.id}>
                <ReportCard comment={comment} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

// 보고 코멘트가 있는 PR 번호. 큰 번호부터
function getReportedPrs(commentsByPr: Map<number, Comment[]>): number[] {
  const prs: number[] = [];
  for (const [pr, comments] of commentsByPr) {
    if (comments.length > 0) {
      prs.push(pr);
    }
  }
  return prs.sort((left, right) => right - left);
}

// 마지막 실행에서 검사 명령이 낸 글. 읽지 못하면 그리지 않는다
function CommandLog({ pr }: { pr: number }) {
  const resultQuery = useQuery(testResultOptions(pr));
  const result = resultQuery.data ?? null;
  const logQuery = useQuery(
    testFileOptions(result === null ? null : pr, result?.at ?? "", "command.log"),
  );
  if (!logQuery.data) {
    return null;
  }
  return (
    <details className={styles.log}>
      <summary>검사 명령 출력 보기</summary>
      <pre>{logQuery.data}</pre>
    </details>
  );
}

function ReportCard({ comment }: { comment: Comment }) {
  // 코멘트의 첫 줄이 제목이고 나머지가 본문이다
  const [firstLine, ...restLines] = comment.body.trim().split("\n");
  const body = restLines.join("\n").trim();
  return (
    <article className={styles.reportCard}>
      <header className={styles.reportCardHead}>
        <div className={styles.reportTitle}>
          <MarkdownView text={makeCommentTitle(firstLine)} inline />
        </div>
        <span className={styles.reportMeta}>
          <a
            href={comment.html_url}
            target="_blank"
            rel="noopener noreferrer"
            title={`${getFullTimeText(comment.created_at)} · GitHub 에서 보기(새 탭)`}
          >
            <time dateTime={comment.created_at}>{getShortTimeText(comment.created_at)}</time>
          </a>
        </span>
      </header>
      {body !== "" && (
        <div className={styles.reportBody}>
          <MarkdownView text={body} />
        </div>
      )}
    </article>
  );
}
