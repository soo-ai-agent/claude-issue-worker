import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { issueDetailOptions } from "@/lib/github/issue";
import type { IssueDetail } from "@/types/issue-detail";

/** 이슈 하나의 자세한 정보를 읽습니다. 이슈 화면과 같은 조회 옵션이라 캐시를 함께 써요. */
export function useGetIssueDetail(issueNumber: number): UseQueryResult<IssueDetail, Error> {
  return useQuery(issueDetailOptions(issueNumber));
}
