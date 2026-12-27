// 테스터가 읽는 설정 세 가지. 앞의 둘이 비어 있으면 테스터가 일하지 않는다
import { isSameTestPaths } from "@/features/tests/utils/test-paths";

export interface TesterValues {
  CLAUDE_TEST_COMMAND: string;
  CLAUDE_TEST_PATHS: string;
  CLAUDE_TEST_CAPTURE_DIR?: string;
}

interface TesterSetting {
  name: keyof TesterValues;
  label: string;
  isRequired: boolean;
}

export const TESTER_SETTINGS: TesterSetting[] = [
  { name: "CLAUDE_TEST_COMMAND", label: "검사 명령", isRequired: true },
  { name: "CLAUDE_TEST_PATHS", label: "테스트 경로", isRequired: true },
  { name: "CLAUDE_TEST_CAPTURE_DIR", label: "캡처 폴더", isRequired: false },
];

export function isSameSetting(name: keyof TesterValues, left: string, right: string): boolean {
  if (name === "CLAUDE_TEST_PATHS") {
    return isSameTestPaths(left, right);
  }
  return left.trim() === right.trim();
}

// 꼭 적어야 하는데 비어 있는 설정의 이름
export function getMissingLabels(values: Record<string, string>): string[] {
  const missing = TESTER_SETTINGS.filter(({ name, isRequired }) => isRequired && !values[name]);
  return missing.map((setting) => setting.label);
}

export function isTesterWorking(values: Record<string, string>): boolean {
  return getMissingLabels(values).length === 0;
}
