import { FieldKind, type SettingField } from "@/features/settings/types/setting-field";

/** 테스터가 쓰는 설정입니다. 프로젝트 설정과 E2E 테스트 설정이 함께 써요. */
export const TEST_COMMAND_FIELDS: readonly SettingField[] = [
  {
    name: "CLAUDE_TEST_COMMAND",
    label: "검사 명령",
    kind: FieldKind.TEXT,
    placeholder: "예: npm ci && npx tsc --noEmit && npm test",
    help: "테스터가 일을 마친 뒤 저장소 맨 위에서 이 명령을 돌려요. 명령이 성공(종료 코드 0)해야 통과예요. 테스터를 쓰면 꼭 적어 주세요. 비우면 테스터가 PR 에 알리고 멈춰요.",
  },
  {
    name: "CLAUDE_TEST_PATHS",
    label: "테스트 경로",
    kind: FieldKind.TEXT,
    placeholder: "예: tests/* *.test.ts",
    help: "테스터가 고칠 수 있는 파일 경로예요. 여러 개면 띄어쓰기로 나눠요. 테스터를 쓰면 꼭 적어 주세요. 비우면 테스터가 PR 에 알리고 멈춰요.",
  },
];

export const TEST_CAPTURE_FIELD: SettingField = {
  name: "CLAUDE_TEST_CAPTURE_DIR",
  label: "캡처 폴더",
  kind: FieldKind.TEXT,
  placeholder: "예: test-results",
  help: "검사 명령이 화면 캡처를 남기는 폴더예요. 적으면 Actions 아티팩트로 90일 보관하고, 그림은 E2E 테스트 → 캡처에서 봐요. 이 폴더는 .gitignore 에 넣어요.",
};
