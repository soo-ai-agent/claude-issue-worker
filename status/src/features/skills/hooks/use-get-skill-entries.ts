import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { SharedSkillEntry } from "@/features/skills/types/shared-skill-entry";
import { skillEntriesOptions } from "@/features/skills/api/shared-skills";

export function useGetSkillEntries(repo: string, ref: string): UseQueryResult<SharedSkillEntry[], Error> {
  return useQuery(skillEntriesOptions(repo, ref));
}
