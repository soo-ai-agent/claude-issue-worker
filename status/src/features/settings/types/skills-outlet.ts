import type { SharedSkill } from "@/api/shared-skills";
import type { SkillsSource } from "@/features/settings/hooks/use-skills-source";

/** 스킬 화면의 틀이 아래 화면에 넘기는 값입니다. */
export interface SkillsOutlet {
  readonly values: Readonly<Record<string, string>>;
  readonly source: SkillsSource;
}

/** 연결된 공유 스킬 저장소와 그 버전의 스킬입니다. */
export interface ConnectedSkills {
  readonly values: Readonly<Record<string, string>>;
  readonly repo: string;
  // 목록과 본문을 읽는 버전(고정한 버전이나 기본 브랜치)
  readonly readRef: string;
  // 고치기와 PR 은 기본 브랜치에서 시작한다
  readonly defaultBranch: string;
  readonly canWrite: boolean;
  readonly skills: readonly SharedSkill[];
}
