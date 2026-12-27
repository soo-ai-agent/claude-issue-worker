export interface WorkflowRun {
  id: number;
  name: string;
  path: string;
  display_title: string;
  status: string;
  conclusion: string | null;
  run_started_at: string;
  updated_at: string;
  html_url: string;
}
