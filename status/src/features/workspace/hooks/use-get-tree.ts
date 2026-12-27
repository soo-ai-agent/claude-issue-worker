import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { treeOptions } from "@/lib/github/workspace";
import type { TreeEntry } from "@/types/shared";

export function useGetTree(branch: string): UseQueryResult<TreeEntry[], Error> {
  return useQuery(treeOptions(branch));
}
