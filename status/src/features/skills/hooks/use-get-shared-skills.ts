import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { sharedSkillsOptions } from "@/features/skills/api/shared-skills";
import { type SharedSkill } from "@/features/skills/types/shared-skill";

export function useGetSharedSkills(repo: string, ref: string): UseQueryResult<readonly SharedSkill[], Error> {
  return useQuery(sharedSkillsOptions(repo, ref));
}
