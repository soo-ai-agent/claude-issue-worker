import type { Commit } from "@/types/github/commit";

export interface CommitEntryView {
  commit: Commit;
  order: number;
  subject: string;
  taskNumberText: string | null;
  isBig: boolean;
}
