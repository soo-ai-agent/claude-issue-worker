/** PR 병합 요청입니다. */
export interface Merge {
  readonly number: number;
  // 화면에 보이던 커밋만 병합한다. 그사이 커밋이 들어오면 GitHub 이 409 로 거절한다
  readonly sha: string;
  readonly method: string;
}
