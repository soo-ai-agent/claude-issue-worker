import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { evalSkillsOptions } from "@/features/eval/api/eval";

export function useGetEvalSkills(): UseQueryResult<string[], Error> {
  return useQuery(evalSkillsOptions());
}
