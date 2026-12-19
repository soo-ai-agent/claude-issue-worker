import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { MarkdownView } from "@/components/ui/markdown";
import { StatusBadge } from "@/components/ui/status-badge";
import { NoTester } from "@/features/tests/components/no-tester";
import { PrPicker, usePickedPr } from "@/features/tests/components/pr-picker";
import { useGetTestFile, useGetTestResult } from "@/features/tests/hooks/use-get-test-result";
import { type TestRows, useGetTestRows } from "@/features/tests/hooks/use-get-test-rows";
import type { TestResult } from "@/features/tests/types/tests";
import { VERDICT_TEXT, VERDICT_TONE, verdictOfComment } from "@/features/tests/utils/tests";
import type { Comment } from "@/types/github";
import { clockText, dayText } from "@/utils/time";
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
    return <p className={styles.muted}>아직 테스터가 남긴 결과 보고가 없어요.</p>;
  }
  const comments: Comment[] = (tests.commentsByPr.get(picked) ?? []).toReversed();
  return (
    <div className={styles.page}>
      <PrPicker prs={prs} picked={picked} onPick={pick} />
      <CommandLog pr={picked} />
      <ul className={styles.list}>
        {comments.map((comment: Comment) => {
          const verdict = verdictOfComment(comment);
          return (
            <li key={comment.id} className={styles.report}>
              <div className={styles.runningLine}>
                <StatusBadge tone={VERDICT_TONE[verdict]} label={VERDICT_TEXT[verdict]} />
                <span className={styles.muted}>{dayText(comment.created_at)} {clockText(comment.created_at)}</span>
                <a href={comment.html_url} target="_blank" rel="noopener noreferrer">GitHub 에서 보기(새 탭)</a>
              </div>
              {/* 제목 줄은 배지로 보였다 */}
              <MarkdownView text={comment.body.split("\n").slice(1).join("\n")} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
