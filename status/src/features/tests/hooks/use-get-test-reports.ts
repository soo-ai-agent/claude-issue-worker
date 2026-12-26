import { type UseQueryResult, useQueries } from "@tanstack/react-query";

import { testReportOptions } from "@/lib/github/tests";

export function useGetTestReports(prs: readonly number[], isEnabled: boolean): UseQueryResult<string | null, Error>[] {
  return useQueries({ queries: prs.map((pr: number) => testReportOptions(pr, isEnabled)) });
}
