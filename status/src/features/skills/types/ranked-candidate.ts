import type { RepoCandidate } from "@/features/skills/types/repo-candidate";

export interface RankedCandidate extends RepoCandidate {
  readonly isLikely: boolean;
  readonly isConnected: boolean;
}
