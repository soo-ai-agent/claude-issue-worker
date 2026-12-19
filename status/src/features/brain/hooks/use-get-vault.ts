import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { brainQueryKeys, fetchVault } from "@/api/brain";
import type { BrainVault } from "@/features/brain/types/brain";

export function useGetVault(): UseQueryResult<BrainVault, Error> {
  return useQuery({ queryKey: brainQueryKeys.vault, queryFn: fetchVault });
}
