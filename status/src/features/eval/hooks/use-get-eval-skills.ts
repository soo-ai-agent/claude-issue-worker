import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { evalQueryKeys, fetchEvalSkills } from "@/api/eval";

export function useGetEvalSkills(): UseQueryResult<readonly string[], Error> {
  return useQuery({ queryKey: evalQueryKeys.skills, queryFn: fetchEvalSkills });
}
