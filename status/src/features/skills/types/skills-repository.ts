import type { Repository } from "@/types/github/repository";

/** 스킬 저장소와 기본 브랜치의 머리 커밋입니다. 커밋이 하나도 없으면 headSha 는 빈 글자입니다. */
export interface SkillsRepository {
  readonly repository: Repository;
  readonly headSha: string;
}
