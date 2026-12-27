export interface CommitFile {
  filename: string;
  additions: number;
  deletions: number;
  status: string;
  previous_filename?: string;
  patch?: string;
}
