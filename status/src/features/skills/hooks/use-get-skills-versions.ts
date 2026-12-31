import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { SkillsVersions } from "@/features/skills/api/skill-sources";
import { skillsVersionsOptions } from "@/features/skills/api/skill-sources";

export function useGetSkillsVersions(repo: string): UseQueryResult<SkillsVersions, Error> {
  return useQuery(skillsVersionsOptions(repo));
}
