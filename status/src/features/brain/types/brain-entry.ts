/** git/trees 에서 brain/ 아래만 남긴 항목입니다. 폴더도 들어 있어 폴더 나무를 그릴 수 있습니다. */
export interface BrainEntry {
  readonly path: string;
  readonly type: string;
  // 폴더에는 sha 가 있어도 쓰지 않는다
  readonly sha: string;
}
