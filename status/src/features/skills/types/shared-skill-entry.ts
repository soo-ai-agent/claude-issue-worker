/** 공유 스킬 하나입니다. path 는 SKILL.md 가 든 폴더입니다. */
export interface SharedSkillEntry {
  readonly group: string;
  readonly name: string;
  readonly path: string;
}
