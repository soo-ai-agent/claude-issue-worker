import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { vaultOptions } from "@/features/brain/api/brain";
import type { BrainVault } from "@/features/brain/types";

export function useGetVault(): UseQueryResult<BrainVault, Error> {
  return useQuery(vaultOptions());
}
