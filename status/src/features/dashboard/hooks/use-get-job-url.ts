import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchJobUrl, issueQueryKeys, runUrl } from "@/api/issue";
import { JOB_WAIT_INTERVAL_MS } from "@/config/dashboard";

/**
 * 도는 실행의 잡 화면 주소입니다. GitHub 은 그 화면에서 로그를 한 줄씩 바로 보여 줘요.
 * 잡이 생기기 전이거나 못 읽으면 실행 화면 주소예요. runId 가 null 이면 읽지 않고 undefined 예요.
 */
export function useGetJobUrl(runId: number | null): string | undefined {
  const query: UseQueryResult<string, Error> = useQuery({
    queryKey: issueQueryKeys.jobUrl(runId ?? 0),
    queryFn: (): Promise<string> => fetchJobUrl(runId ?? 0),
    enabled: runId !== null,
    // 잡이 아직 없어 실행 주소를 받았으면 다시 읽는다. 잡 주소를 얻으면 바뀌지 않는다
    refetchInterval: (state): number | false =>
      runId !== null && state.state.data === runUrl(runId) ? JOB_WAIT_INTERVAL_MS : false,
  });
  return runId === null ? undefined : query.data ?? runUrl(runId);
}
