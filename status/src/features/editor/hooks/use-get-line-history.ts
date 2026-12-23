import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchLineHistory, lineHistoryQueryKeys, type LineHistoryRange } from "@/api/line-history";

/**
 * 파일의 줄마다 마지막으로 고친 때입니다. 「줄마다 고친 때 보기」를 켰을 때만 읽어요(isEnabled).
 * 커밋 번호가 키에 있어, 새 커밋이 올라오면 그 커밋의 기록을 다시 읽어요.
 */
export function useGetLineHistory(ref: string, path: string, isEnabled: boolean): UseQueryResult<readonly LineHistoryRange[], Error> {
  return useQuery({
    queryKey: lineHistoryQueryKeys.file(ref, path),
    queryFn: (): Promise<readonly LineHistoryRange[]> => fetchLineHistory(ref, path),
    enabled: isEnabled,
    // 커밋 번호로 읽은 기록은 바뀌지 않는다. 껐다 켤 때마다 다시 읽지 않는다. HEAD(아직 커밋이 없는 이슈)는 가리키는 커밋이 바뀔 수 있다
    staleTime: ref === "HEAD" ? 0 : Infinity,
  });
}
