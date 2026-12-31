import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import { skillsRepositoryOptions } from "@/features/skills/api/shared-skills";

export function useGetSkillsRepository(repo: string): UseQueryResult<SkillsRepository | null, Error> {
  return useQuery(skillsRepositoryOptions(repo));
}
