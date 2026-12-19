import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import type { TextFile } from "@/api/contents";
import { fetchSkillText, sharedSkillsQueryKeys } from "@/api/shared-skills";

export function useGetSkillText(repo: string, ref: string, path: string): UseQueryResult<TextFile | null, Error> {
  return useQuery({
    queryKey: sharedSkillsQueryKeys.text(repo, ref, path),
    queryFn: () => fetchSkillText(repo, ref, path),
  });
}
