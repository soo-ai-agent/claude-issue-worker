import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchIssueChangedFiles, issueQueryKeys } from "@/api/issue";
import { fetchTreeAt } from "@/api/workspace";
import type { ChangedFile, TreeEntry } from "@/features/workspace/types/workspace";
import type { IssueDetail } from "@/types/dashboard";

/**
 * 이슈의 코드를 읽을 기준입니다. PR 이 있으면 PR 의 마지막 커밋, PR 전이면 작업 브랜치의 마지막 커밋,
 * 커밋이 없으면 기본 브랜치(HEAD)예요.
 */
export function codeRefOfIssue(detail: IssueDetail): string {
  return detail.pullRequest?.head.sha ?? detail.commits.at(-1)?.sha ?? "HEAD";
}

/** 그 기준의 파일 목록입니다. 커밋 번호로 읽으면 내용이 바뀌지 않아요. */
export function useGetCodeTree(ref: string): UseQueryResult<readonly TreeEntry[], Error> {
  return useQuery({
    queryKey: issueQueryKeys.codeTree(ref),
    queryFn: (): Promise<readonly TreeEntry[]> => fetchTreeAt(ref),
    staleTime: ref === "HEAD" ? 0 : Infinity,
  });
}

/** 이 이슈에서 바뀐 파일입니다. 새 커밋이 오르면(ref 가 바뀌면) 다시 읽어요. */
export function useGetIssueChangedFiles(detail: IssueDetail): UseQueryResult<readonly ChangedFile[], Error> {
  return useQuery({
    queryKey: issueQueryKeys.changedFiles(detail.issue.number, codeRefOfIssue(detail)),
    queryFn: (): Promise<readonly ChangedFile[]> => fetchIssueChangedFiles(detail),
    staleTime: Infinity,
  });
}
