import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { Repository } from "@/types/github/repository";
import { repositoryOptions } from "@/lib/github/repository";

export function useGetRepository(): UseQueryResult<Repository, Error> {
  return useQuery(repositoryOptions());
}
