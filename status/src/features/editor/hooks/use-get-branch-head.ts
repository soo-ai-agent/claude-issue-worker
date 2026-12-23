import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { commitQueryKeys, fetchBranchHead } from "@/api/commit";
import { RELOAD_INTERVAL_MS } from "@/config/dashboard";

/** 브랜치의 머리 커밋입니다. 브랜치가 없으면 null 이에요. 닫힌 이슈의 작업 브랜치는 읽지 않아요(isEnabled). */
export function useGetBranchHead(branch: string, isEnabled: boolean): UseQueryResult<string | null, Error> {
  return useQuery({
    queryKey: commitQueryKeys.branchHead(branch),
    queryFn: (): Promise<string | null> => fetchBranchHead(branch),
    enabled: isEnabled,
    // 이슈 정보와 같은 주기로 다시 읽는다. 화면을 열어 둔 사이 일꾼이나 다른 사람이 커밋하면 이슈의 커밋만 바뀌고 이 값이 옛것에 머물러 올리기가 끝없이 막힌다
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}
