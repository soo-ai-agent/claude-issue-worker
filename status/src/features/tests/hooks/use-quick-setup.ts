import type { UseQueryResult } from "@tanstack/react-query";

import { useGetRepoSurvey } from "@/features/tests/hooks/use-get-repo-survey";
import { type SetupAdvice, makeSetupAdvice } from "@/features/tests/utils/tester-setup";
import type { RepoSurvey } from "@/types/repo-survey";

export type QuickSetupView =
  | { readonly status: "pending" }
  | { readonly status: "success"; readonly advice: SetupAdvice; readonly isReadFailed: boolean };

export function useQuickSetup(): QuickSetupView {
  const surveyQuery: UseQueryResult<RepoSurvey | null, Error> = useGetRepoSurvey();
  if (surveyQuery.isPending) {
    return { status: "pending" };
  }
  return { status: "success", advice: makeSetupAdvice(surveyQuery.data ?? null), isReadFailed: surveyQuery.isError };
}
