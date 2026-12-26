import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { skillChangesOptions } from "@/features/skills/api/shared-skills";
import { type SkillFileChange } from "@/features/skills/types/skill-file-change";

export function useGetSkillChanges(repo: string, base: string, head: string): UseQueryResult<readonly SkillFileChange[], Error> {
  return useQuery(skillChangesOptions(repo, base, head));
}
