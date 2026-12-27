export interface CommitStatus {
  id: number;
  context: string;
  state: string;
  target_url: string | null;
}
