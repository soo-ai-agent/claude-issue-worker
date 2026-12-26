export interface SkillNode {
  readonly group: string;
  readonly name: string;
  readonly path: string;
  readonly description: string;
  readonly appliesTo: readonly string[];
  readonly hasAppliesTo: boolean;
}
