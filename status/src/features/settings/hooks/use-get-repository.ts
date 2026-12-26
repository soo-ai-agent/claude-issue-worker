import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { repositoryOptions } from "@/lib/github/repository";
import type { Repository } from "@/types/github/repository";

export function useGetRepository(): UseQueryResult<Repository, Error> {
  return useQuery(repositoryOptions());
}
