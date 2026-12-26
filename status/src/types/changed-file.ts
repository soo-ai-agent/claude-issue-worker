export interface ChangedFile {
  readonly filename: string;
  readonly status: string;
  readonly additions: number;
  readonly deletions: number;
  // 바이너리이거나 너무 큰 변경은 GitHub 이 patch 를 보내지 않는다
  readonly patch?: string;
}
