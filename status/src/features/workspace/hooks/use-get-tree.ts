import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { treeOptions } from "@/lib/github/workspace";
import type { TreeEntry } from "@/types/tree-entry";

export function useGetTree(branch: string): UseQueryResult<readonly TreeEntry[], Error> {
  return useQuery(treeOptions(branch));
}
