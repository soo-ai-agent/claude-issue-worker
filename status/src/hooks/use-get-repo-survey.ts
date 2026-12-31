import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { RepoSurvey } from "@/types/repo-survey";
import { repoSurveyOptions } from "@/lib/github/tests";

export function useGetRepoSurvey(): UseQueryResult<RepoSurvey | null, Error> {
  return useQuery(repoSurveyOptions());
}
