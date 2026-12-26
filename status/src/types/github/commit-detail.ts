import type { CommitFile } from "@/types/github/commit-file";

export interface CommitDetail {
  readonly files: readonly CommitFile[];
}
