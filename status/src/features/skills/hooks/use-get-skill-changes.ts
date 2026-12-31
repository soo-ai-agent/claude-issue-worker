import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { SkillFileChange } from "@/features/skills/api/shared-skills";
import { skillChangesOptions } from "@/features/skills/api/shared-skills";

export function useGetSkillChanges(repo: string, base: string, head: string): UseQueryResult<SkillFileChange[], Error> {
  return useQuery(skillChangesOptions(repo, base, head));
}
