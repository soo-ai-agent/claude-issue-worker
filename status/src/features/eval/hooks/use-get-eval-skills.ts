import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { evalSkillsOptions } from "@/features/eval/api/eval";

export function useGetEvalSkills(): UseQueryResult<string[], Error> {
  return useQuery(evalSkillsOptions());
}
