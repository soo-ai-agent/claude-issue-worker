import type { MatchReason } from "@/features/skills/types/match-reason";

export interface TermMatch {
  readonly termId: string;
  readonly reason: MatchReason;
  readonly viaTermId: string | null;
  readonly evidence: readonly string[];
}
