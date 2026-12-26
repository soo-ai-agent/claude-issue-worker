// ponytail: 브랜치와 태그를 100개씩만 읽으므로 그 뒤의 것은 이름을 직접 적어야 한다
export interface SkillsVersions {
  readonly branches: readonly string[];
  readonly tags: readonly string[];
}
