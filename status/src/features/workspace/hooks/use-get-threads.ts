import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchThreads, workspaceQueryKeys } from "@/api/workspace";
import { RELOAD_INTERVAL_MS } from "@/config/dashboard";
import type { Thread } from "@/features/workspace/types/workspace";

export function useGetThreads(workspaceName: string): UseQueryResult<readonly Thread[], Error> {
  return useQuery({
    queryKey: workspaceQueryKeys.threads(workspaceName),
    queryFn: (): Promise<readonly Thread[]> => fetchThreads(workspaceName),
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}
