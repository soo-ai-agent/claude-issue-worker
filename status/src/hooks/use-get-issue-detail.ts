import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { IssueDetail } from "@/types/issue-detail";
import { issueDetailOptions } from "@/lib/github/issue";

export function useGetIssueDetail(issueNumber: number): UseQueryResult<IssueDetail, Error> {
  return useQuery(issueDetailOptions(issueNumber));
}
