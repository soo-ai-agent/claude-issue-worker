import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { skillPullsOptions } from "@/features/skills/api/shared-skills";
import type { PullRequest } from "@/types/github/pull-request";

export function useGetSkillPulls(repo: string): UseQueryResult<readonly PullRequest[], Error> {
  return useQuery(skillPullsOptions(repo));
}
