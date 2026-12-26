import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { jobUrlOptions } from "@/lib/github/issue";

/** 도는 실행의 잡 화면 주소 조회입니다. GitHub 은 그 화면에서 로그를 한 줄씩 바로 보여 줘요. runId 가 null 이면 읽지 않아요. */
export function useGetJobUrl(runId: number | null): UseQueryResult<string, Error> {
  return useQuery(jobUrlOptions(runId));
}
