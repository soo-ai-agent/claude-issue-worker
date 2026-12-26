import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { skillsRepositoryOptions } from "@/features/skills/api/shared-skills";
import { type SkillsRepository } from "@/features/skills/types/skills-repository";

/** repo 가 빈 글자면 읽지 않습니다. */
export function useGetSkillsRepository(repo: string): UseQueryResult<SkillsRepository | null, Error> {
  return useQuery(skillsRepositoryOptions(repo));
}
