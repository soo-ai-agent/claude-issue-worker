import type { MatchReason } from "@/features/skills/types/match-reason";

export interface TermMatch {
  termId: string;
  reason: MatchReason;
  viaTermId: string | null;
  evidence: string[];
}
