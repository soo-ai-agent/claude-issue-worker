import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { skillTextOptions } from "@/features/skills/api/shared-skills";
import type { TextFile } from "@/lib/github/contents";

export function useGetSkillText(
  repo: string,
  ref: string,
  path: string,
): UseQueryResult<TextFile | null, Error> {
  return useQuery(skillTextOptions(repo, ref, path));
}
