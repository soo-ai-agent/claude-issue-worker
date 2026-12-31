import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { Skill } from "@/lib/github/setup";
import { localSkillsOptions } from "@/lib/github/setup";

export function useGetLocalSkills(addDirs: string | undefined): UseQueryResult<Skill[], Error> {
  return useQuery(localSkillsOptions(addDirs));
}
