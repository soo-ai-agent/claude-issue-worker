import { TESTER_SETTING_ROWS, type TesterValues } from "@/features/tests/utils/tester-setup";

type SettingRow = readonly [keyof TesterValues, string, boolean];

/** 테스터를 돌리는 워크플로 파일입니다. 엔진이 이 이름으로 불러요. */
export const TEST_WORKFLOW_FILE: string = ".github/workflows/claude-test.yml";
/** 엔진 저장소에 있는 그 파일의 원본입니다. */
export const TEST_WORKFLOW_URL: string = `https://github.com/soo-ai-agent/claude-issue-worker/blob/main/template/${TEST_WORKFLOW_FILE}`;

/** 꼭 적어야 하는데 비어 있는 설정 칸의 이름입니다. */
export function missingSettingLabelsOf(values: Readonly<Record<string, string | undefined>>): string[] {
  return TESTER_SETTING_ROWS
    .filter(([name, , isRequired]: SettingRow): boolean => isRequired && !values[name])
    .map(([, label]: SettingRow): string => label);
}

/** 꼭 적을 칸이 이미 차 있는지입니다. 차 있으면 테스터는 돌고 있어요. */
export function isTesterWorking(saved: Readonly<Record<string, string>>): boolean {
  return TESTER_SETTING_ROWS.every(([name, , isRequired]: SettingRow): boolean => !isRequired || (saved[name] ?? "") !== "");
}
