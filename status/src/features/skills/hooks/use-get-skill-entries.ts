import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { skillEntriesOptions } from "@/features/skills/api/shared-skills";
import type { SharedSkillEntry } from "@/features/skills/types/shared-skill-entry";

export function useGetSkillEntries(repo: string, ref: string): UseQueryResult<readonly SharedSkillEntry[], Error> {
  return useQuery(skillEntriesOptions(repo, ref));
}
