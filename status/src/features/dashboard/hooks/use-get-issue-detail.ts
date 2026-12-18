import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchIssueDetail, issueQueryKeys } from "@/api/issue";
import { RELOAD_INTERVAL_MS } from "@/config/dashboard";
import type { IssueDetail } from "@/types/dashboard";

export function useGetIssueDetail(issueNumber: number): UseQueryResult<IssueDetail, Error> {
  function queryFn(): Promise<IssueDetail> {
    return fetchIssueDetail(issueNumber);
  }

  return useQuery({
    queryKey: issueQueryKeys.detail(issueNumber),
    queryFn: queryFn,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}
