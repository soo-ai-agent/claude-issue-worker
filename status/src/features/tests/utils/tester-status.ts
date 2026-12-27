import { TESTER_SETTINGS } from "@/features/tests/utils/tester-setup";

export const TEST_WORKFLOW_FILE = ".github/workflows/claude-test.yml";
export const TEST_WORKFLOW_URL = `https://github.com/soo-ai-agent/claude-issue-worker/blob/main/template/${TEST_WORKFLOW_FILE}`;

export function getMissingSettingLabels(values: Readonly<Record<string, string | undefined>>): string[] {
  return TESTER_SETTINGS
    .filter((setting) => setting.isRequired && !values[setting.name])
    .map((setting) => setting.label);
}

export function isTesterWorking(saved: Readonly<Record<string, string>>): boolean {
  return getMissingSettingLabels(saved).length === 0;
}
