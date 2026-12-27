import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { localSkillsOptions, type Skill } from "@/lib/github/setup";

export function useGetSkills(addDirs: string | undefined): UseQueryResult<Skill[], Error> {
  return useQuery(localSkillsOptions(addDirs));
}
