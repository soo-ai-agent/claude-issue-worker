export interface CommitFile {
  readonly filename: string;
  readonly additions: number;
  readonly deletions: number;
  // added, removed, modified, renamed 들
  readonly status: string;
  // 이름을 바꾼 파일에만 온다
  readonly previous_filename?: string;
  // 바이너리이거나 너무 큰 파일에는 오지 않는다
  readonly patch?: string;
}
