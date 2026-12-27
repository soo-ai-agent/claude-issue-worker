import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingField } from "@/features/settings/types/setting-field";

const MODELS: [string, string][] = [
  ["opus", "Opus — 가장 꼼꼼해요 (느리고 비싸요)"],
  ["sonnet", "Sonnet — 품질과 속도가 고르게 좋아요"],
  ["haiku", "Haiku — 빠르고 싸요 (쉬운 일에 맞아요)"],
];

function makeModelField(
  name: string,
  label: string,
  emptyText: string,
  help: string,
): SettingField {
  return { name, label, kind: FieldKind.SELECT, options: [["", emptyText], ...MODELS], help };
}

export const MODEL_FIELDS: SettingField[] = [
  makeModelField(
    "CLAUDE_MODEL",
    "공통 모델",
    "Claude Code 기본 (기본)",
    "따로 정하지 않은 역할이 모두 이 모델을 써요.",
  ),
  makeModelField(
    "CLAUDE_WORK_MODEL",
    "일꾼",
    "공통 모델을 따름 (기본)",
    "이슈를 받아 코드를 고치고 PR 을 여는 역할이에요.",
  ),
  makeModelField(
    "CLAUDE_TEST_MODEL",
    "테스터",
    "공통 모델을 따름 (기본)",
    "일꾼이 고친 코드에 테스트를 더하고 돌려 보는 역할이에요.",
  ),
  makeModelField(
    "CLAUDE_REVIEW_MODEL",
    "리뷰어",
    "공통 모델을 따름 (기본)",
    "PR 을 읽고 고칠 점을 짚는 역할이에요.",
  ),
  makeModelField(
    "CLAUDE_WORKSPACE_MODEL",
    "대화로 작업",
    "공통 모델을 따름 (기본)",
    "「대화로 작업」 화면에서 사람과 대화하며 일하는 역할이에요.",
  ),
];
