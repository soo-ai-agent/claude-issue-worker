import type { UseQueryResult } from "@tanstack/react-query";

import { useGetRepoSurvey } from "@/features/tests/hooks/use-get-repo-survey";
import { useGetSettings } from "@/features/tests/hooks/use-get-settings";
import { TEST_WORKFLOW_FILE, getMissingSettingLabels } from "@/features/tests/utils/tester-status";
import type { SettingsFile } from "@/lib/github/settings";
import type { RepoSurvey } from "@/types/repo-survey";

export type TesterStatusView =
  | { readonly status: "hidden" }
  | {
    readonly status: "shown";
    readonly missing: readonly string[];
    readonly hasNoWorkflow: boolean;
  };

export function useTesterStatus(): TesterStatusView {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const surveyQuery: UseQueryResult<RepoSurvey | null, Error> = useGetRepoSurvey();
  if (!settingsQuery.isSuccess) {
    return { status: "hidden" };
  }
  const hasNoWorkflow: boolean = surveyQuery.data !== null && surveyQuery.data !== undefined && !surveyQuery.data.paths.includes(TEST_WORKFLOW_FILE);
  return { status: "shown", missing: getMissingSettingLabels(settingsQuery.data.values), hasNoWorkflow: hasNoWorkflow };
}
