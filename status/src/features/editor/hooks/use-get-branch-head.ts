import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { branchHeadOptions } from "@/features/editor/api/commit";

export function useGetBranchHead(branch: string, isEnabled: boolean): UseQueryResult<string | null, Error> {
  return useQuery(branchHeadOptions(branch, isEnabled));
}
