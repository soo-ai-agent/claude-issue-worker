import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { sharedSkillsOptions } from "@/features/skills/api/shared-skills";
import { type SharedSkill } from "@/features/skills/types/shared-skill";

/** ref 의 모든 공유 스킬과 설명입니다. ref 가 빈 글자면 읽지 않습니다. */
export function useGetSharedSkills(repo: string, ref: string): UseQueryResult<readonly SharedSkill[], Error> {
  return useQuery(sharedSkillsOptions(repo, ref));
}
