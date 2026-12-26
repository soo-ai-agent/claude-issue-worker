import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { testRunsOptions } from "@/lib/github/tests";
import type { WorkflowRun } from "@/types/github/workflow-run";

/** 최근 테스트 실행입니다. 테스터를 쓰지 않는 저장소면 null 이에요. */
export function useGetTestRuns(): UseQueryResult<readonly WorkflowRun[] | null, Error> {
  return useQuery(testRunsOptions());
}
