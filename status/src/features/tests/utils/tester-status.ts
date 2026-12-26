import { TESTER_SETTING_ROWS, type TesterValues } from "@/features/tests/utils/tester-setup";

type SettingRow = readonly [keyof TesterValues, string, boolean];

export const TEST_WORKFLOW_FILE: string = ".github/workflows/claude-test.yml";
export const TEST_WORKFLOW_URL: string = `https://github.com/soo-ai-agent/claude-issue-worker/blob/main/template/${TEST_WORKFLOW_FILE}`;

export function getMissingSettingLabels(values: Readonly<Record<string, string | undefined>>): string[] {
  return TESTER_SETTING_ROWS
    .filter(([name, , isRequired]: SettingRow): boolean => isRequired && !values[name])
    .map(([, label]: SettingRow): string => label);
}

export function isTesterWorking(saved: Readonly<Record<string, string>>): boolean {
  return TESTER_SETTING_ROWS.every(([name, , isRequired]: SettingRow): boolean => !isRequired || (saved[name] ?? "") !== "");
}
