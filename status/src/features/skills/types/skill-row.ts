import type { SkillSource } from "@/features/skills/types/skill-source";

/** 역할별 스킬 표의 한 줄입니다. overridesShared 는 같은 이름의 공유 스킬을 로컬이 덮었다는 뜻입니다. */
export interface SkillRow {
  readonly name: string;
  readonly description: string;
  readonly source: SkillSource;
  readonly overridesShared: boolean;
}
