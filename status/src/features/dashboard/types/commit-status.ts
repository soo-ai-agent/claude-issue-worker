export interface CommitStatus {
  readonly id: number;
  readonly context: string;
  readonly state: string;
  readonly target_url: string | null;
}
