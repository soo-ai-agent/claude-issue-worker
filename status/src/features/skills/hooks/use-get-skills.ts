import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { localSkillsOptions, type Skill } from "@/lib/github/setup";

export function useGetSkills(addDirs: string | undefined): UseQueryResult<readonly Skill[], Error> {
  return useQuery(localSkillsOptions(addDirs));
}
