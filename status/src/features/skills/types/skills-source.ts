import type { SharedSkill } from "@/features/skills/types/shared-skill";
import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import type { Loaded } from "@/features/skills/types/loaded";

/** 설정에 적힌 공유 스킬 저장소와, 그 저장소에서 읽은 것입니다. */
export interface SkillsSource {
  readonly repo: string;
  readonly pinnedRef: string;
  readonly groups: readonly string[];
  // 목록과 본문을 읽는 버전(고정한 버전이나 기본 브랜치). 저장소를 읽기 전에는 빈 글자다
  readonly readRef: string;
  // 저장소가 없거나 토큰이 볼 수 없으면 data 가 null 이다. repo 가 빈 글자면 읽지 않아 pending 에 머문다
  readonly repository: Loaded<SkillsRepository | null>;
  readonly shared: Loaded<readonly SharedSkill[]>;
}
