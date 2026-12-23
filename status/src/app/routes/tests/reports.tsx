import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownView } from "@/components/ui/markdown";
import { REPOSITORY, TESTS_PATH } from "@/config/dashboard";
import { NoTester } from "@/features/tests/components/no-tester";
import { commentTitle } from "@/features/dashboard/utils/comment-title";
import { PrPicker } from "@/features/tests/components/pr-picker";
import { useGetTestFile } from "@/features/tests/hooks/use-get-test-file";
import { useGetTestResult } from "@/features/tests/hooks/use-get-test-result";
import { type TestRows, useGetTestRows } from "@/features/tests/hooks/use-get-test-rows";
import { usePickedPr } from "@/features/tests/hooks/use-picked-pr";
import type { TestResult } from "@/features/tests/types/tests";
import type { Comment } from "@/types/github";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/app/routes/tests/tests.module.css";

function CommandLog({ pr }: { readonly pr: number }): JSX.Element | null {
  const resultQuery: UseQueryResult<TestResult | null, Error> = useGetTestResult(pr);
  const result: TestResult | null | undefined = resultQuery.data;
  const logQuery: UseQueryResult<string | null, Error> = useGetTestFile(result ? pr : null, result?.at ?? "", "command.log");
  if (!logQuery.data) {
    return null;
  }
  return (
    <details className={styles.log}>
      <summary>마지막 검사 명령 출력 전체</summary>
      <pre>{logQuery.data}</pre>
    </details>
  );
}

export function TestReportsRoute(): JSX.Element {
  const tests: TestRows = useGetTestRows();
  const prs: number[] = [...tests.commentsByPr.keys()]
    .filter((pr: number) => (tests.commentsByPr.get(pr)?.length ?? 0) > 0)
    .toSorted((a: number, b: number) => b - a);
  const [picked, pick] = usePickedPr(prs);
  if (tests.isPending) {
    return <QueryLoading />;
  }
  if (tests.loadError !== null) {
    return <QueryErrorNotice error={tests.loadError} />;
  }
  if (tests.rows === null) {
    return <NoTester />;
  }
  if (picked === null) {
    return (
      <EmptyState
        title="아직 테스터가 남긴 결과 보고가 없어요."
        description="테스터는 PR 을 테스트할 때마다 판정과 근거를 PR 코멘트로 남겨요. 그 보고를 여기서 PR 별로 모아 봐요."
        action={<Link className="button" to={TESTS_PATH}>PR 테스트하러 가기</Link>}
      />
    );
  }
  const comments: Comment[] = (tests.commentsByPr.get(picked) ?? []).toReversed();
  return (
    <div className={styles.page}>
      <PrPicker prs={prs} picked={picked} onPick={pick} />
      <p className={styles.muted}>
        최신 보고가 맨 위에 와요.{" "}
        <a href={`https://github.com/${REPOSITORY}/pull/${picked}`} target="_blank" rel="noopener noreferrer">GitHub 에서 이 PR 보기(새 탭)</a>
      </p>
      <CommandLog pr={picked} />
      <ul className={styles.list}>
        {comments.map((comment: Comment) => {
          const [headline = "", ...lines] = comment.body.trim().split("\n");
          const rest: string = lines.join("\n").trim();
          return (
            <li key={comment.id}>
              {/* 이슈 테스트 탭의 코멘트 카드와 같은 틀: 판정이 든 제목 줄이 먼저 읽히고, 시각은 오른쪽에 조용히 둔다. PR 은 위 고르기 칸에 이미 있어 카드마다 되풀이하지 않는다 */}
              <article className={styles.reportCard}>
                <header className={styles.reportCardHead}>
                  <div className={styles.reportTitle}>
                    <MarkdownView text={commentTitle(headline)} inline />
                  </div>
                  <span className={styles.reportMeta}>
                    <a href={comment.html_url} target="_blank" rel="noopener noreferrer" title={`${fullTimeText(comment.created_at)} · GitHub 에서 보기(새 탭)`}>
                      <time dateTime={comment.created_at}>{shortTimeText(comment.created_at)}</time>
                    </a>
                  </span>
                </header>
                {rest === "" ? null : <div className={styles.reportBody}><MarkdownView text={rest} /></div>}
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
