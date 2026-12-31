import type { JSX } from "react";
import type { Board } from "@/types/board";
import type { TestResult } from "@/types/test-result";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import { type UseQueryResult } from "@tanstack/react-query";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownView } from "@/components/ui/markdown";
import { getIssuePath, TESTS_PATH } from "@/config/paths";
import { makeCommentTitle } from "@/features/dashboard/utils/comment-title";
import { makeIssueFinder } from "@/features/logs/utils/base-issue";
import { getPullUrl } from "@/features/logs/utils/log-target";
import { FailedTests } from "@/features/tests/components/failed-tests";
import { NoTester } from "@/features/tests/components/no-tester";
import { PrPicker } from "@/features/tests/components/pr-picker";
import styles from "@/features/tests/components/tests.module.css";
import { usePickedPr, type PickedPr } from "@/features/tests/hooks/use-picked-pr";
import { useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { Comment } from "@/types/github/comment";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import baseStyles from "@/components/ui/base.module.css";
import { ButtonLink } from "@/components/ui/button-link";
import { useGetTestFile } from "@/hooks/use-get-test-file";
import { useGetTestResult } from "@/hooks/use-get-test-result";
import { useGetBoard } from "@/hooks/use-get-board";

export function TestReportsRoute(): JSX.Element {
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

function Reports({ commentsByPr }: { commentsByPr: Map<number, Comment[]> }): JSX.Element {
  const prs: number[] = getReportedPrs(commentsByPr);
  const { picked, missing, pick }: PickedPr = usePickedPr(prs);
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const findIssueOfPull: IssueOfPull = makeIssueFinder(boardQuery.data?.pullRequests ?? []);
  const options = prs.map((pr: number) => ({ pr, issue: findIssueOfPull(pr) }));
  const testLink: JSX.Element = <ButtonLink to={TESTS_PATH}>PR 테스트하러 가기</ButtonLink>;

  if (missing !== null) {
    return (
      <div className={styles.page}>
        <PrPicker options={options} picked={null} onPick={pick} />
        <EmptyState title={`PR #${missing} 의 결과 보고가 아직 없어요.`} description="최근에 테스트한 PR 의 보고만 여기에 나와요. 다른 PR 은 위에서 골라 주세요." action={testLink} />
      </div>
    );
  }
  if (picked === null) {
    return <EmptyState title="아직 테스터가 남긴 결과 보고가 없어요." action={testLink} />;
  }
  const comments: Comment[] = commentsByPr.get(picked) ?? [];
  const [latest, ...earlier] = comments.toReversed();
  const issue: number | null = findIssueOfPull(picked);

  return (
    <div className={styles.page}>
      <PrPicker options={options} picked={picked} onPick={pick} />
      <p className={styles.muted}>
        {issue !== null ? (
          <>
            <Link to={getIssuePath(issue, "test")}>이슈 #{issue}</Link>
            {" · "}
          </>
        ) : (
          <></>
        )}
        <a href={getPullUrl(picked)} target="_blank" rel="noopener noreferrer">
          GitHub 에서 PR 보기(새 탭)
        </a>
      </p>
      <CommandLog pr={picked} />
      {latest !== undefined ? (
        <>
          <FailedTests report={latest.body} />
          <ReportCard comment={latest} />
        </>
      ) : (
        <></>
      )}
      {earlier.length > 0 ? (
        <details className={styles.earlier}>
          <summary>
            앞선 보고 <span className={baseStyles.data}>{earlier.length}</span>개
          </summary>
          <ul className={styles.list}>
            {earlier.map(
              (comment: Comment): JSX.Element => (
                <li key={comment.id}>
                  <ReportCard comment={comment} />
                </li>
              ),
            )}
          </ul>
        </details>
      ) : (
        <></>
      )}
    </div>
  );
}

function getReportedPrs(commentsByPr: Map<number, Comment[]>): number[] {
  const prs: number[] = [];
  for (const [pr, comments] of commentsByPr) {
    if (comments.length > 0) {
      prs.push(pr);
    }
  }
  return prs.sort((left: number, right: number): number => right - left);
}

function CommandLog({ pr }: { pr: number }): JSX.Element {
  const resultQuery: UseQueryResult<TestResult | null, Error> = useGetTestResult(pr);
  const result: TestResult | null = resultQuery.data ?? null;
  const logQuery: UseQueryResult<string | null, Error> = useGetTestFile(result === null ? null : pr, result?.at ?? "", "command.log");
  if (!logQuery.data) {
    return <></>;
  }
  return (
    <details className={styles.log}>
      <summary>검사 명령 출력 보기</summary>
      <pre>{logQuery.data}</pre>
    </details>
  );
}

function ReportCard({ comment }: { comment: Comment }): JSX.Element {
  const [firstLine, ...restLines] = comment.body.trim().split("\n");
  const body: string = restLines.join("\n").trim();
  return (
    <article className={styles.reportCard}>
      <header className={styles.reportCardHead}>
        <div className={styles.reportTitle}>
          <MarkdownView text={makeCommentTitle(firstLine)} inline />
        </div>
        <span className={styles.reportMeta}>
          <a href={comment.html_url} target="_blank" rel="noopener noreferrer" title={`${getFullTimeText(comment.created_at)} · GitHub 에서 보기(새 탭)`}>
            <time dateTime={comment.created_at}>{getShortTimeText(comment.created_at)}</time>
          </a>
        </span>
      </header>
      {body !== "" ? (
        <div className={styles.reportBody}>
          <MarkdownView text={body} />
        </div>
      ) : (
        <></>
      )}
    </article>
  );
}
