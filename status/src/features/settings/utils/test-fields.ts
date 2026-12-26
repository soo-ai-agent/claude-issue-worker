import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingField } from "@/features/settings/types/setting-field";

/**
 * 꼭 적어야 하는 칸을 비웠는지 봅니다. 비운 채로 저장하면 테스터가 PR 을 확인하지 않고 멈춰요.
 *
 * @param value - 칸에 적힌 값.
 * @returns 비었으면 고칠 말, 적혀 있으면 null.
 */
export function requiredProblem(value: string): string | null {
  return value.trim() === ""
    ? "이 칸은 비워 둘 수 없어요. 비우면 테스터가 PR 을 확인하지 않고 멈춰요. 원래 값으로 돌리려면 아래 「되돌리기」를 눌러요."
    : null;
}

/** 테스터가 쓰는 설정입니다. E2E 테스트의 설정 탭에서 고쳐요. 적혀 있던 값을 비운 채로는 저장하지 못해요. */
export const TEST_COMMAND_FIELDS: readonly SettingField[] = [
  {
    name: "CLAUDE_TEST_COMMAND",
    label: "검사 명령",
    kind: FieldKind.TEXT,
    placeholder: "예: npm ci && npx tsc --noEmit && npm test",
    check: requiredProblem,
    help: "프로젝트에서 평소 쓰는 테스트 명령을 적어요. 오류 없이 끝나면 통과예요. 꼭 적어야 해요.",
  },
  {
    name: "CLAUDE_TEST_PATHS",
    label: "테스트 경로",
    kind: FieldKind.TEXT,
    placeholder: "예: tests/* *.test.ts",
    check: requiredProblem,
    help: "테스터가 쓰고 고칠 수 있는 테스트 파일의 자리예요. 여러 곳이면 띄어쓰기로 나눠요. 꼭 적어야 해요.",
  },
];

export const TEST_CAPTURE_FIELD: SettingField = {
  name: "CLAUDE_TEST_CAPTURE_DIR",
  label: "캡처 폴더",
  kind: FieldKind.TEXT,
  placeholder: "예: test-results",
  fold: "화면 테스트를 쓸 때만 — 캡처 폴더",
  help: "테스트가 화면 사진을 저장하는 폴더예요. 사진은 40장까지(한 장 2MB) 올리고 90일 보관해요. 이 폴더는 .gitignore 에 넣어 주세요.",
};
