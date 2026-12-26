import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { skillChangesOptions } from "@/features/skills/api/shared-skills";
import { type SkillFileChange } from "@/features/skills/types/skill-file-change";

/** base 와 head 가 같거나 비면 읽지 않습니다. */
export function useGetSkillChanges(repo: string, base: string, head: string): UseQueryResult<readonly SkillFileChange[], Error> {
  return useQuery(skillChangesOptions(repo, base, head));
}
