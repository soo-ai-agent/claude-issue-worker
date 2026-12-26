import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { issueDetailOptions } from "@/lib/github/issue";
import type { IssueDetail } from "@/types/issue-detail";

export function useGetIssueDetail(issueNumber: number): UseQueryResult<IssueDetail, Error> {
  return useQuery(issueDetailOptions(issueNumber));
}
