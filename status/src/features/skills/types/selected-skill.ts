import type { SkillRow } from "@/features/skills/types/skill-row";

/** 역할에게 실으려고 고른 스킬 하나입니다. row 는 고를 수 있는 스킬 가운데 이름이 같은 것이고, 없으면 null 이에요. */
export interface SelectedSkill {
  readonly name: string;
  readonly row: SkillRow | null;
}
