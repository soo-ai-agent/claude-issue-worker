import { settingsFileOptions } from "@/lib/github/settings";
import { repoSurveyOptions } from "@/lib/github/tests";
import { useQuery } from "@tanstack/react-query";
import { TEST_WORKFLOW_FILE, getMissingSettingLabels } from "@/features/tests/utils/tester-status";
export type TesterStatusView =
  | { status: "hidden" }
  | {
      status: "shown";
      missing: string[];
      hasNoWorkflow: boolean;
    };

export function useTesterStatus(): TesterStatusView {
  const settingsQuery = useQuery(settingsFileOptions());
  const surveyQuery = useQuery(repoSurveyOptions());
  if (!settingsQuery.isSuccess) {
    return { status: "hidden" };
  }
  const hasNoWorkflow =
    surveyQuery.data !== null &&
    surveyQuery.data !== undefined &&
    !surveyQuery.data.paths.includes(TEST_WORKFLOW_FILE);
  return {
    status: "shown",
    missing: getMissingSettingLabels(settingsQuery.data.values),
    hasNoWorkflow,
  };
}
