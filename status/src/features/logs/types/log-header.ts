export interface LogHeader {
  readonly role: string;
  readonly runId: number;
  readonly attempt: number;
  readonly target: string | null;
  readonly issue: number | null;
  readonly status: string;
  readonly started: string;
  readonly finished: string;
  readonly doneText: string | null;
}
