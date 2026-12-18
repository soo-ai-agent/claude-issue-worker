import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchSkills, type Skill, setupQueryKeys } from "@/api/setup";

export function useGetSkills(): UseQueryResult<readonly Skill[], Error> {
  return useQuery({ queryKey: setupQueryKeys.skills, queryFn: fetchSkills });
}
