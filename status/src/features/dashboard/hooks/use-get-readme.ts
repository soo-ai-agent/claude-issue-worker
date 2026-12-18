import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchReadmeText, readmeQueryKeys } from "@/api/readme";

export function useGetReadme(): UseQueryResult<string, Error> {
  return useQuery({ queryKey: readmeQueryKeys.readme, queryFn: fetchReadmeText });
}
