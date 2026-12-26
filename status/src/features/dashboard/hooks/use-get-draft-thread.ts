import { type Query, type UseQueryResult, useQuery } from "@tanstack/react-query";

import { LIVE_INTERVAL_MS, RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { draftThreadOptions } from "@/features/dashboard/api/draft-threads";
import { useGetWorkspaceRuns } from "@/features/dashboard/hooks/use-get-workspace-runs";
import { isAnsweringDraft } from "@/features/dashboard/utils/draft-run";
import type { workspaceQueryKeys } from "@/lib/github/workspace";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";

type DraftThreadQuery = Query<Thread | null, Error, Thread | null, ReturnType<typeof workspaceQueryKeys.thread>>;

/**
 * 초안 대화 하나를 읽습니다.
 *
 * @param isEnabled - 기록이 있을 수 있는지. 새 대화는 첫 말을 보내기 전까지 읽지 않아요.
 * @param isWaiting - 보낸 말의 첫 차례를 기다리는 중인지. 그동안은 자주 읽어요.
 */
export function useGetDraftThread(threadId: string, isEnabled: boolean, isWaiting: boolean): UseQueryResult<Thread | null, Error> {
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();

  // 답하는 동안에는 활동을 2초마다 읽는다. 바뀌지 않은 응답은 304 라 사용량이 들지 않는다. 멈춘 차례는 기다리지 않는다
  function interval(query: DraftThreadQuery): number {
    return isWaiting || isAnsweringDraft(query.state.data?.turns ?? [], runsQuery.data ?? [], Date.now()) ? LIVE_INTERVAL_MS : RELOAD_INTERVAL_MS;
  }

  return useQuery({ ...draftThreadOptions(threadId), refetchInterval: interval, enabled: isEnabled });
}
