import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchSkillView, sharedSkillsQueryKeys } from "@/api/shared-skills";

export function useGetSkillView(repo: string, ref: string, path: string): UseQueryResult<string, Error> {
  return useQuery({
    queryKey: sharedSkillsQueryKeys.view(repo, ref, path),
    queryFn: () => fetchSkillView(repo, ref, path),
  });
}
