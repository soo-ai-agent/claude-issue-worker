import type { RepoCandidate } from "@/features/skills/types/repo-candidate";

export interface RankedCandidate extends RepoCandidate {
  readonly isLikelySkillRepo: boolean;
  readonly isConnected: boolean;
}
