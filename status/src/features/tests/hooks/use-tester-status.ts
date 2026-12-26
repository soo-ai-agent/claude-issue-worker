import type { UseQueryResult } from "@tanstack/react-query";

import { useGetRepoSurvey } from "@/features/tests/hooks/use-get-repo-survey";
import { useGetSettings } from "@/features/tests/hooks/use-get-settings";
import { TEST_WORKFLOW_FILE, missingSettingLabelsOf } from "@/features/tests/utils/tester-status";
import type { SettingsFile } from "@/lib/github/settings";
import type { RepoSurvey } from "@/types/repo-survey";

export type TesterStatusView =
  // 설정 파일을 아직 읽지 못했다. 아무것도 그리지 않는다
  | { readonly status: "hidden" }
  | {
    readonly status: "shown";
    // 꼭 적어야 하는데 비어 있는 칸의 이름
    readonly missing: readonly string[];
    // 테스터를 돌리는 파일이 저장소에 없다
    readonly hasNoWorkflow: boolean;
  };

/** 테스터가 지금 도는지, 안 돈다면 무엇이 비었는지입니다. */
export function useTesterStatus(): TesterStatusView {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const surveyQuery: UseQueryResult<RepoSurvey | null, Error> = useGetRepoSurvey();
  if (!settingsQuery.isSuccess) {
    return { status: "hidden" };
  }
  // 파일 목록을 읽었을 때만 워크플로 파일이 없다고 말한다
  const hasNoWorkflow: boolean = surveyQuery.data !== null && surveyQuery.data !== undefined && !surveyQuery.data.paths.includes(TEST_WORKFLOW_FILE);
  return { status: "shown", missing: missingSettingLabelsOf(settingsQuery.data.values), hasNoWorkflow: hasNoWorkflow };
}
