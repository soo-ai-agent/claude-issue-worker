import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { CodeTree } from "@/types/code-tree";
import { codeTreeOptions } from "@/lib/github/issue";

export function useGetCodeTree(ref: string): UseQueryResult<CodeTree, Error> {
  return useQuery(codeTreeOptions(ref));
}
