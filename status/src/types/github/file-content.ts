export interface FileContent {
  readonly sha: string;
  // 1MB 를 넘는 파일은 빈 글자로 온다
  readonly content: string;
  readonly size: number;
}
