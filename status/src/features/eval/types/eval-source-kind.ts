/** 견줄 결과가 어디 있는지입니다. 기본 브랜치 최신, 기본 브랜치의 커밋, PR 입니다. */
export enum EvalSourceKind {
  LATEST = "latest",
  COMMIT = "commit",
  PULL = "pull",
}
