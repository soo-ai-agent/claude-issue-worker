import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { codeRefOfIssue } from "@/features/dashboard/utils/code-ref";
import { issueChangedFilesOptions } from "@/lib/github/issue";
import type { IssueDetail } from "@/types/issue-detail";
import type { ChangedFile } from "@/types/changed-file";

/** 이 이슈에서 바뀐 파일입니다. 새 커밋이 오르면(ref 가 바뀌면) 다시 읽어요. 이슈가 없으면(기본 브랜치) 요청 없이 빈 목록이에요. */
export function useGetIssueChangedFiles(detail: IssueDetail | null): UseQueryResult<readonly ChangedFile[], Error> {
  return useQuery(issueChangedFilesOptions(detail, detail === null ? "" : codeRefOfIssue(detail)));
}
