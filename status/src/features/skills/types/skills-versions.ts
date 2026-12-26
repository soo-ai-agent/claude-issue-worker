/** 저장소의 브랜치와 태그 이름입니다. 한 쪽(100개)만 읽습니다. */
export interface SkillsVersions {
  readonly branches: readonly string[];
  readonly tags: readonly string[];
}
