import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { repoSurveyOptions } from "@/lib/github/tests";
import type { RepoSurvey } from "@/types/shared";

export function useGetRepoSurvey(): UseQueryResult<RepoSurvey | null, Error> {
  return useQuery(repoSurveyOptions());
}
