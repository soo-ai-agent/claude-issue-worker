import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchIssueChangedFiles, issueQueryKeys } from "@/api/issue";
import { codeRefOfIssue } from "@/features/dashboard/utils/code-ref";
import type { ChangedFile } from "@/features/workspace/types/workspace";
import type { IssueDetail } from "@/types/dashboard";

/** 이 이슈에서 바뀐 파일입니다. 새 커밋이 오르면(ref 가 바뀌면) 다시 읽어요. 이슈가 없으면(기본 브랜치) 요청 없이 빈 목록이에요. */
export function useGetIssueChangedFiles(detail: IssueDetail | null): UseQueryResult<readonly ChangedFile[], Error> {
  return useQuery({
    queryKey: issueQueryKeys.changedFiles(detail?.issue.number ?? 0, detail === null ? "" : codeRefOfIssue(detail)),
    queryFn: async (): Promise<readonly ChangedFile[]> => (detail === null ? [] : fetchIssueChangedFiles(detail)),
    staleTime: Infinity,
  });
}
