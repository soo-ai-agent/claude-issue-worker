import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { vaultOptions } from "@/features/brain/api/brain";
import type { BrainVault } from "@/features/brain/types/brain-vault";

export function useGetVault(): UseQueryResult<BrainVault, Error> {
  return useQuery(vaultOptions());
}
