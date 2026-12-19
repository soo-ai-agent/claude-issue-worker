import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchSkillChanges, type SkillFileChange, sharedSkillsQueryKeys } from "@/api/shared-skills";

/** base 와 head 가 같거나 비면 읽지 않습니다. */
export function useGetSkillChanges(repo: string, base: string, head: string): UseQueryResult<readonly SkillFileChange[], Error> {
  return useQuery({
    queryKey: sharedSkillsQueryKeys.changes(repo, base, head),
    queryFn: () => fetchSkillChanges(repo, base, head),
    enabled: base !== "" && head !== "" && base !== head,
  });
}
