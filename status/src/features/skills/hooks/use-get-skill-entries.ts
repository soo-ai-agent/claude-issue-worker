import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { skillEntriesOptions } from "@/features/skills/api/shared-skills";
import type { SharedSkillEntry } from "@/features/skills/types";

export function useGetSkillEntries(
  repo: string,
  ref: string,
): UseQueryResult<SharedSkillEntry[], Error> {
  return useQuery(skillEntriesOptions(repo, ref));
}
