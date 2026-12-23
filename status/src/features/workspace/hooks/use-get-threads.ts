import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchThreads, workspaceQueryKeys } from "@/api/workspace";
import { RELOAD_INTERVAL_MS, RUNNING_INTERVAL_MS } from "@/config/dashboard";
import { useGetWorkspaceRuns } from "@/features/workspace/hooks/use-get-workspace-runs";
import { type Thread, TurnState } from "@/features/workspace/types/workspace";
import { isStoppedTurn } from "@/features/workspace/utils/workspace";

export function useGetThreads(workspaceName: string): UseQueryResult<readonly Thread[], Error> {
  // 실행 목록은 같은 키로 함께 쓰므로 따로 더 부르지 않는다
  const runs = useGetWorkspaceRuns().data ?? [];
  return useQuery({
    queryKey: workspaceQueryKeys.threads(workspaceName),
    queryFn: (): Promise<readonly Thread[]> => fetchThreads(workspaceName),
    // 어느 대화든 답하는 중이면 활동을 자주 읽는다. 폴더 목록은 304 라 사용량이 들지 않고, 대화 파일은 sha 가 바뀐 것만 읽는다.
    // 실행이 죽어 멈춘 차례는 기다리지 않는다
    refetchInterval: (query): number =>
      query.state.data?.some((thread: Thread) => {
        const last = thread.turns.at(-1);
        return last !== undefined && last.state === TurnState.RUNNING && !isStoppedTurn(last, runs, Date.now());
      })
        ? RUNNING_INTERVAL_MS
        : RELOAD_INTERVAL_MS,
  });
}
