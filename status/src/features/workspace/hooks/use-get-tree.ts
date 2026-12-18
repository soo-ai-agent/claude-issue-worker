import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchTree, workspaceQueryKeys } from "@/api/workspace";
import type { TreeEntry } from "@/features/workspace/types/workspace";

export function useGetTree(branch: string): UseQueryResult<readonly TreeEntry[], Error> {
  return useQuery({ queryKey: workspaceQueryKeys.tree(branch), queryFn: (): Promise<readonly TreeEntry[]> => fetchTree(branch) });
}
