export interface Merge {
  readonly number: number;
  // 그사이 새 커밋이 들어오면 GitHub 이 이 값을 보고 409 로 병합을 막는다.
  readonly sha: string;
  readonly method: string;
}
