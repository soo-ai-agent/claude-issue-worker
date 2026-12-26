export interface CheckRun {
  readonly id: number;
  readonly name: string;
  readonly status: string;
  // 끝나지 않은 검사는 GitHub 이 null 로 보낸다
  readonly conclusion: string | null;
  readonly html_url: string;
}
