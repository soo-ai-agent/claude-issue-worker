import { type UseQueryResult, useQueries } from "@tanstack/react-query";

import { testReportOptions } from "@/lib/github/tests";

/** PR 마다 테스터 보고(report.md)의 글입니다. 받은 PR 순서대로예요. 보고는 덧붙는 정보라 화면을 막지 않아요. */
export function useGetTestReports(prs: readonly number[], isEnabled: boolean): UseQueryResult<string | null, Error>[] {
  return useQueries({ queries: prs.map((pr: number) => testReportOptions(pr, isEnabled)) });
}
