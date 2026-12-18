import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchWorkspaces, workspaceQueryKeys } from "@/api/workspace";
import type { Workspace } from "@/features/workspace/types/workspace";

export function useGetWorkspaces(): UseQueryResult<readonly Workspace[], Error> {
  return useQuery({ queryKey: workspaceQueryKeys.list, queryFn: fetchWorkspaces });
}
