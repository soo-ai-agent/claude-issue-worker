import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { latestTestedPrOptions } from "@/features/impact/api/import-graph";

export function useGetLatestTestedPr(isEnabled: boolean): UseQueryResult<number | null, Error> {
  return useQuery(latestTestedPrOptions(isEnabled));
}
