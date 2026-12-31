import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { TextFile } from "@/lib/github/contents";
import { skillTextOptions } from "@/features/skills/api/shared-skills";

export function useGetSkillText(repo: string, ref: string, path: string): UseQueryResult<TextFile | null, Error> {
  return useQuery(skillTextOptions(repo, ref, path));
}
