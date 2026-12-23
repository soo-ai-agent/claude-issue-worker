import type { UseQueryResult } from "@tanstack/react-query";

import type { SharedSkill, SkillsRepository } from "@/api/shared-skills";

/** 설정에 적힌 공유 스킬 저장소와, 그 저장소에서 읽은 것입니다. */
export interface SkillsSource {
  readonly repo: string;
  readonly pinnedRef: string;
  readonly groups: readonly string[];
  // 목록과 본문을 읽는 버전(고정한 버전이나 기본 브랜치). 저장소를 읽기 전에는 빈 글자다
  readonly readRef: string;
  readonly repositoryQuery: UseQueryResult<SkillsRepository | null, Error>;
  readonly sharedQuery: UseQueryResult<readonly SharedSkill[], Error>;
}
