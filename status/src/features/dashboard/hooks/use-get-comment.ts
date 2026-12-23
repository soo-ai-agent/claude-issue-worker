import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchComment, issueQueryKeys } from "@/api/issue";
import { LIVE_INTERVAL_MS } from "@/config/dashboard";
import type { Comment } from "@/types/github";

/** 코멘트 하나를 2초마다 다시 읽습니다. 역할이 도는 동안의 활동 코멘트에 써요. id 를 모르거나 isEnabled 가 false 면 읽지 않아요. */
export function useGetComment(id: number | undefined, isEnabled: boolean): UseQueryResult<Comment, Error> {
  return useQuery({
    queryKey: issueQueryKeys.comment(id ?? 0),
    queryFn: (): Promise<Comment> => fetchComment(id ?? 0),
    enabled: id !== undefined && isEnabled,
    refetchInterval: LIVE_INTERVAL_MS,
  });
}
