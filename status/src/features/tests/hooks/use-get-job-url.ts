import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { runUrl } from "@/config/dashboard";
import { jobUrlOptions } from "@/lib/github/issue";

/**
 * 도는 실행의 잡 화면 주소입니다. GitHub 은 그 화면에서 로그를 한 줄씩 바로 보여 줘요.
 * 잡이 생기기 전이거나 못 읽으면 실행 화면 주소예요. runId 가 null 이면 읽지 않고 undefined 예요.
 */
export function useGetJobUrl(runId: number | null): string | undefined {
  const jobUrlQuery: UseQueryResult<string, Error> = useQuery(jobUrlOptions(runId));
  return runId === null ? undefined : jobUrlQuery.data ?? runUrl(runId);
}
