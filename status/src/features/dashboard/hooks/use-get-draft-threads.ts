import { type Query, type UseQueryResult, useQuery } from "@tanstack/react-query";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { RELOAD_INTERVAL_MS, RUNNING_INTERVAL_MS } from "@/config/refresh-interval";
import { useGetWorkspaceRuns } from "@/features/dashboard/hooks/use-get-workspace-runs";
import { hasAnsweringDraft } from "@/features/dashboard/utils/draft-run";
import { threadsOptions, type workspaceQueryKeys } from "@/lib/github/workspace";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";

type DraftThreadsQuery = Query<readonly Thread[], Error, readonly Thread[], ReturnType<typeof workspaceQueryKeys.threads>>;

/** 이슈 초안 대화를 모두 읽습니다. */
export function useGetDraftThreads(): UseQueryResult<readonly Thread[], Error> {
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();

  // 어느 대화든 답하는 중이면 활동을 자주 읽는다. 폴더 목록은 304 라 사용량이 들지 않고, 대화 파일은 sha 가 바뀐 것만 읽는다
  function interval(query: DraftThreadsQuery): number {
    return hasAnsweringDraft(query.state.data ?? [], runsQuery.data ?? [], Date.now()) ? RUNNING_INTERVAL_MS : RELOAD_INTERVAL_MS;
  }

  return useQuery({ ...threadsOptions(ISSUE_DRAFT_WORKSPACE), refetchInterval: interval });
}
