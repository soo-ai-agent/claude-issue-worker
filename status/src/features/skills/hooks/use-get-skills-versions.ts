import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { skillsVersionsOptions } from "@/features/skills/api/skill-sources";
import type { SkillsVersions } from "@/features/skills/types";

export function useGetSkillsVersions(repo: string): UseQueryResult<SkillsVersions, Error> {
  return useQuery(skillsVersionsOptions(repo));
}
