import { type SetupOption, TESTER_SETTING_ROWS, type TesterValues, isSameSetting } from "@/features/tests/utils/tester-setup";

type SettingRow = readonly [keyof TesterValues, string, boolean];

export function getSettingHint(option: SetupOption, name: keyof TesterValues): string {
  if (name === "CLAUDE_TEST_COMMAND") {
    return option.commandHint;
  }
  if (name === "CLAUDE_TEST_PATHS") {
    return "테스터는 여기에 맞는 파일만 새로 쓰거나 고쳐요";
  }
  return "테스트가 찍은 화면 사진을 이 폴더에서 모아요";
}

export function isSameOption(option: SetupOption, values: Readonly<Record<string, string>>): boolean {
  return TESTER_SETTING_ROWS.every(([name]: SettingRow): boolean => {
    const next: string | undefined = option.values[name];
    return next === undefined || isSameSetting(name, next, values[name] ?? "");
  });
}

export function getChangedValues(option: SetupOption, saved: Readonly<Record<string, string>>): Record<string, string> {
  const changed: [string, string][] = Object.entries(option.values)
    .filter(([name, value]: [string, string]): boolean => !isSameSetting(name as keyof TesterValues, value, saved[name] ?? ""));
  return Object.fromEntries(changed);
}
