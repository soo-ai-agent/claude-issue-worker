import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchRepository, repositoryQueryKeys } from "@/api/repository";
import type { Repository } from "@/types/github";

export function useGetRepository(): UseQueryResult<Repository, Error> {
  return useQuery({ queryKey: repositoryQueryKeys.repository, queryFn: fetchRepository });
}
