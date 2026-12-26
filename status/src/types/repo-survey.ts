/** 저장소 기본 브랜치에서 읽은 것입니다. manifest 는 맨 위 package.json(없으면 pyproject.toml)의 글이에요. */
export interface RepoSurvey {
  readonly paths: readonly string[];
  readonly manifest: string | null;
}
