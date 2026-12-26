export interface CommitFile {
  readonly filename: string;
  readonly additions: number;
  readonly deletions: number;
  readonly status: string;
  readonly previous_filename?: string;
  readonly patch?: string;
}
