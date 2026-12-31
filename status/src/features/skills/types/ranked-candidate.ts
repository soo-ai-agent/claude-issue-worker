import type { RepoCandidate } from "@/features/skills/types/repo-candidate";

export interface RankedCandidate extends RepoCandidate {
  isLikelySkillRepo: boolean;
  isConnected: boolean;
}
