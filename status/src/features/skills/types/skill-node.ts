export interface SkillNode {
  readonly group: string;
  readonly name: string;
  // SKILL.md 가 든 폴더
  readonly path: string;
  readonly description: string;
  // SKILL.md 의 applies-to. 없으면 그룹 이름이 용어일 때 그 용어 하나, 아니면 빈 목록
  readonly appliesTo: readonly string[];
  // applies-to 를 스킬에 직접 적었는지(false 면 그룹 이름으로 대신함)
  readonly declared: boolean;
}
