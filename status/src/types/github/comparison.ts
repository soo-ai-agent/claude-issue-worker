import type { Commit } from "@/types/github/commit";

export interface Comparison {
  readonly commits: readonly Commit[];
}
