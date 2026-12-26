import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { branchHeadOptions } from "@/features/editor/api/commit";

/** 브랜치의 머리 커밋입니다. 브랜치가 없으면 null 이에요. 닫힌 이슈의 작업 브랜치는 읽지 않아요(isEnabled). */
export function useGetBranchHead(branch: string, isEnabled: boolean): UseQueryResult<string | null, Error> {
  return useQuery(branchHeadOptions(branch, isEnabled));
}
