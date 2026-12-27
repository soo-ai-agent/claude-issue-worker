export interface LogHeader {
  role: string;
  runId: number;
  attempt: number;
  target: string | null;
  issue: number | null;
  status: string;
  started: string;
  finished: string;
  doneText: string | null;
}
