import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { workspaceRunsOptions } from "@/lib/github/workspace";
import type { WorkflowRun } from "@/types/github/workflow-run";

// 작업 공간 기능(workspace)의 조회 hook 과 같은 옵션이다. 캐시를 함께 써서 요청이 늘지 않는다
export function useGetWorkspaceRuns(): UseQueryResult<readonly WorkflowRun[], Error> {
  return useQuery(workspaceRunsOptions());
}
