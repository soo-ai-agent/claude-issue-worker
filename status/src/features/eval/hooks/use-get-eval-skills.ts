import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { evalSkillsOptions } from "@/features/eval/api/eval";

export function useGetEvalSkills(): UseQueryResult<readonly string[], Error> {
  return useQuery(evalSkillsOptions());
}
