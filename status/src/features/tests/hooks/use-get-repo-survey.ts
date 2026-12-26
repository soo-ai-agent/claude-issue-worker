import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { repoSurveyOptions } from "@/lib/github/tests";
import type { RepoSurvey } from "@/types/repo-survey";

export function useGetRepoSurvey(): UseQueryResult<RepoSurvey | null, Error> {
  return useQuery(repoSurveyOptions());
}
