export interface WorkflowRun {
  readonly id: number;
  readonly name: string;
  readonly path: string;
  readonly display_title: string;
  readonly status: string;
  // 끝나지 않은 실행은 GitHub 이 null 로 보낸다
  readonly conclusion: string | null;
  readonly run_started_at: string;
  readonly updated_at: string;
  readonly html_url: string;
}
