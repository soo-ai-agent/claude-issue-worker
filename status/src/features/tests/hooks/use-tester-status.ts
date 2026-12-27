import { useGetRepoSurvey } from "@/features/tests/hooks/use-get-repo-survey";
import { useGetSettings } from "@/features/tests/hooks/use-get-settings";
import { TEST_WORKFLOW_FILE, getMissingSettingLabels } from "@/features/tests/utils/tester-status";
export type TesterStatusView =
  | { readonly status: "hidden" }
  | {
    readonly status: "shown";
    readonly missing: readonly string[];
    readonly hasNoWorkflow: boolean;
  };

export function useTesterStatus(): TesterStatusView {
  const settingsQuery = useGetSettings();
  const surveyQuery = useGetRepoSurvey();
  if (!settingsQuery.isSuccess) {
    return { status: "hidden" };
  }
  const hasNoWorkflow = surveyQuery.data !== null && surveyQuery.data !== undefined && !surveyQuery.data.paths.includes(TEST_WORKFLOW_FILE);
  return { status: "shown", missing: getMissingSettingLabels(settingsQuery.data.values), hasNoWorkflow: hasNoWorkflow };
}
