import { type SetupAdvice, type SetupOption, TESTER_SETTINGS, type TesterSetting, type TesterValues, isSameSetting } from "@/features/tests/utils/tester-setup";
import { isTesterWorking } from "@/features/tests/utils/tester-status";
import type { QuickSetupForm } from "@/types/quick-setup-form";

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
  return TESTER_SETTINGS.every(({ name }: TesterSetting): boolean => {
    const next: string | undefined = option.values[name];
    return next === undefined || isSameSetting(name, next, values[name] ?? "");
  });
}

export function findDefaultOption(advice: SetupAdvice, saved: Readonly<Record<string, string>>): SetupOption | undefined {
  if (advice.project === null) {
    return undefined;
  }
  return advice.options.find((option: SetupOption): boolean => isSameOption(option, saved)) ?? advice.options[0];
}

export function getChangedValues(option: SetupOption, saved: Readonly<Record<string, string>>): Record<string, string> {
  const changed: [string, string][] = Object.entries(option.values)
    .filter(([name, value]: [string, string]): boolean => !isSameSetting(name as keyof TesterValues, value, saved[name] ?? ""));
  return Object.fromEntries(changed);
}

export function makeSetupStatusText(picked: SetupOption | undefined, form: QuickSetupForm): string {
  if (picked === undefined) {
    return "";
  }
  if (isSameOption(picked, form.savedValues)) {
    return "이미 추천대로 설정돼 있어요.";
  }
  if (!isSameOption(picked, form.currentValues)) {
    return isTesterWorking(form.savedValues) ? "지금 설정으로도 테스터가 돌아요. 추천 값으로 바꾸고 싶을 때만 눌러요." : "채운 다음 저장해야 적용돼요.";
  }
  if (form.isSaving) {
    return "저장하는 중이에요…";
  }
  if (form.isSaveFailed) {
    return "저장하지 못했어요. 까닭은 아래 알림에 있어요.";
  }
  return "아직 저장하지 않았어요. 「채운 값 저장」을 눌러야 적용돼요.";
}
