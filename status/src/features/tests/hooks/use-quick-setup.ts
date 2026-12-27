import { repoSurveyOptions } from "@/lib/github/tests";
import { useQuery } from "@tanstack/react-query";
import { type SetupAdvice, makeSetupAdvice } from "@/features/tests/utils/tester-setup";
export type QuickSetupView =
  { status: "pending" } | { status: "success"; advice: SetupAdvice; isReadFailed: boolean };

export function useQuickSetup(): QuickSetupView {
  const surveyQuery = useQuery(repoSurveyOptions());
  if (surveyQuery.isPending) {
    return { status: "pending" };
  }
  return {
    status: "success",
    advice: makeSetupAdvice(surveyQuery.data ?? null),
    isReadFailed: surveyQuery.isError,
  };
}
