import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchSkillEntries, sharedSkillsQueryKeys } from "@/api/shared-skills";
import type { SharedSkillEntry } from "@/features/settings/utils/shared-skills";

/** ref 의 스킬 폴더 목록입니다. 그룹 고르기에 씁니다. ref 가 빈 글자면 읽지 않습니다. */
export function useGetSkillEntries(repo: string, ref: string): UseQueryResult<readonly SharedSkillEntry[], Error> {
  return useQuery({
    queryKey: sharedSkillsQueryKeys.entries(repo, ref),
    queryFn: () => fetchSkillEntries(repo, ref),
    enabled: repo !== "" && ref !== "",
  });
}
