import { keepPreviousData, type UseQueryResult, useQuery } from "@tanstack/react-query";

import { issueQueryKeys } from "@/api/issue";
import { fetchTreeAt } from "@/api/workspace";
import type { CodeTree } from "@/features/workspace/types/workspace";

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
