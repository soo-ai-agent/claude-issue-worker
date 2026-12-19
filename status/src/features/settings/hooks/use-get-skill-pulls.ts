import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchSkillPulls, sharedSkillsQueryKeys } from "@/api/shared-skills";
import type { PullRequest } from "@/types/github";

export function useGetSkillPulls(repo: string): UseQueryResult<readonly PullRequest[], Error> {
  return useQuery({ queryKey: sharedSkillsQueryKeys.pulls(repo), queryFn: () => fetchSkillPulls(repo) });
}
