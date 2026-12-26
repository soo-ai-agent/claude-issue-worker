import type { SelectedSkill } from "@/features/skills/types/selected-skill";

/** 역할 하나와 그 역할에게 늘 실을 스킬입니다. setting 은 설정 파일의 이름이에요. */
export interface RoleSelection {
  readonly setting: string;
  readonly role: string;
  readonly selected: readonly SelectedSkill[];
}
