import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { sharedSkillsOptions } from "@/features/skills/api/shared-skills";

export function useGetSharedSkills(repo: string, ref: string): UseQueryResult<SharedSkill[], Error> {
  return useQuery(sharedSkillsOptions(repo, ref));
}
