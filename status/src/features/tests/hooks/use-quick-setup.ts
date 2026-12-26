import type { UseQueryResult } from "@tanstack/react-query";

import { useGetRepoSurvey } from "@/features/tests/hooks/use-get-repo-survey";
import { type SetupAdvice, adviseSetup } from "@/features/tests/utils/tester-setup";
import type { RepoSurvey } from "@/types/repo-survey";

export type QuickSetupView =
  | { readonly status: "pending" }
  // 저장소를 읽지 못해도(isReadFailed) 보기는 고를 수 있게 둔다
  | { readonly status: "success"; readonly advice: SetupAdvice; readonly isReadFailed: boolean };

/** 저장소를 살펴보고 고른 테스터 설정 추천입니다. */
export function useQuickSetup(): QuickSetupView {
  const surveyQuery: UseQueryResult<RepoSurvey | null, Error> = useGetRepoSurvey();
  if (surveyQuery.isPending) {
    return { status: "pending" };
  }
  return { status: "success", advice: adviseSetup(surveyQuery.data ?? null), isReadFailed: surveyQuery.isError };
}
