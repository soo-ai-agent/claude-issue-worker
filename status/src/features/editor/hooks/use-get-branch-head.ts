import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { branchHeadOptions } from "@/features/editor/api/commit";

export function useGetBranchHead(
  branch: string,
  isEnabled: boolean,
): UseQueryResult<string | null, Error> {
  return useQuery(branchHeadOptions(branch, isEnabled));
}
