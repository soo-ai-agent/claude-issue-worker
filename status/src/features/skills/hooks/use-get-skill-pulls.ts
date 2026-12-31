import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { PullRequest } from "@/types/github/pull-request";
import { skillPullsOptions } from "@/features/skills/api/shared-skills";

export function useGetSkillPulls(repo: string): UseQueryResult<PullRequest[], Error> {
  return useQuery(skillPullsOptions(repo));
}
