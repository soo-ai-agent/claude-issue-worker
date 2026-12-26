import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { codeTreeOptions } from "@/lib/github/issue";
import type { CodeTree } from "@/types/code-tree";

export function useGetCodeTree(ref: string): UseQueryResult<CodeTree, Error> {
  return useQuery(codeTreeOptions(ref));
}
