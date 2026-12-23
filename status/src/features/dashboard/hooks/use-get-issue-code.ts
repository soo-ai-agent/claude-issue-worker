import { keepPreviousData, type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchIssueChangedFiles, issueQueryKeys } from "@/api/issue";
import { fetchTreeAt } from "@/api/workspace";
import type { ChangedFile, CodeTree } from "@/features/workspace/types/workspace";
import type { IssueDetail } from "@/types/dashboard";

/**
 * 이슈의 코드를 읽을 기준입니다. PR 이 있으면 PR 의 마지막 커밋, PR 전이면 작업 브랜치의 마지막 커밋,
 * 커밋이 없으면 기본 브랜치(HEAD)예요.
 */
export function codeRefOfIssue(detail: IssueDetail): string {
  return detail.pullRequest?.head.sha ?? detail.commits.at(-1)?.sha ?? "HEAD";
}

/** 그 기준의 파일 목록입니다. 커밋 번호로 읽으면 내용이 바뀌지 않아요. 기준을 아직 모르면(빈 글자) 읽지 않아요. */
export function useGetCodeTree(ref: string): UseQueryResult<CodeTree, Error> {
  return useQuery({
    queryKey: issueQueryKeys.codeTree(ref),
    queryFn: (): Promise<CodeTree> => fetchTreeAt(ref),
    staleTime: ref === "HEAD" ? 0 : Infinity,
    enabled: ref !== "",
    // 새 커밋이 올라와 기준이 바뀌어도 새 목록을 받을 때까지 앞의 목록을 그대로 보여 준다.
    // 화면이 통째로 「읽는 중」으로 바뀌면 커밋 칸이 사라져, 방금 올린 커밋의 뒷정리(올린 수정 비우기)가 불리지 않는다
    placeholderData: keepPreviousData,
  });
}

/** 이 이슈에서 바뀐 파일입니다. 새 커밋이 오르면(ref 가 바뀌면) 다시 읽어요. 이슈가 없으면(기본 브랜치) 요청 없이 빈 목록이에요. */
export function useGetIssueChangedFiles(detail: IssueDetail | null): UseQueryResult<readonly ChangedFile[], Error> {
  return useQuery({
    queryKey: issueQueryKeys.changedFiles(detail?.issue.number ?? 0, detail === null ? "" : codeRefOfIssue(detail)),
    queryFn: async (): Promise<readonly ChangedFile[]> => (detail === null ? [] : fetchIssueChangedFiles(detail)),
    staleTime: Infinity,
  });
}
