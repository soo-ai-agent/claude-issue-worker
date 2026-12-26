import type { SkillAction } from "@/features/skills/types/skill-action";

/** 스킬 하나를 바꾸는 PR 의 내용입니다. 지우기는 files 를 비우고 폴더의 파일을 모두 지웁니다. */
export interface SkillChange {
  readonly repo: string;
  readonly action: SkillAction;
  readonly group: string;
  readonly name: string;
  readonly files: readonly { readonly path: string; readonly text: string }[];
}
