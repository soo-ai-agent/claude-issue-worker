import type { Commit } from "@/types/github/commit";

export interface CommitEntryView {
  readonly commit: Commit;
  readonly order: number;
  readonly subject: string;
  readonly task: string | null;
  readonly isBig: boolean;
}
