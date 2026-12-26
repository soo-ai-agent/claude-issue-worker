import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { REPOSITORY } from "@/config/dashboard";
import { TESTS_PATH } from "@/config/paths";
import { CommandLog } from "@/features/tests/components/command-log";
import { NoTester } from "@/features/tests/components/no-tester";
import { PrPicker } from "@/features/tests/components/pr-picker";
import { TestReportCard } from "@/features/tests/components/test-report-card";
import { type TestReportsView, useTestReports } from "@/features/tests/hooks/use-test-reports";
import type { TestReport } from "@/features/tests/types/test-report";
import styles from "./tests.module.css";

/**
 * E2E 테스트의 결과 보고 탭입니다. 고른 PR 에 테스터가 남긴 보고를 최근 것부터 보여 줘요.
 *
 * @param titleOf - 보고 첫 줄을 카드 제목으로 읽기 쉽게 고치는 함수. 이슈 화면의 코멘트 카드와 같은 것을 화면이 이어 줘요.
 */
export function TestReports({ titleOf }: { readonly titleOf: (line: string) => string }): JSX.Element {
  const view: TestReportsView = useTestReports();
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  if (view.status === "absent") {
    return <NoTester />;
  }
  if (view.status === "empty") {
    return (
      <EmptyState
        title="아직 테스터가 남긴 결과 보고가 없어요."
        action={<Link className="button" to={TESTS_PATH}>PR 테스트하러 가기</Link>}
      />
    );
  }
  return (
    <div className={styles.page}>
      <PrPicker prs={view.prs} picked={view.picked} onPick={view.pick} />
      <p className={styles.muted}>
        <a href={`https://github.com/${REPOSITORY}/pull/${view.picked}`} target="_blank" rel="noopener noreferrer">GitHub 에서 PR 보기(새 탭)</a>
      </p>
      <CommandLog pr={view.picked} />
      <ul className={styles.list}>
        {view.reports.map((report: TestReport): JSX.Element => (
          <li key={report.id}>
            <TestReportCard report={report} titleOf={titleOf} />
          </li>
        ))}
      </ul>
    </div>
  );
}
