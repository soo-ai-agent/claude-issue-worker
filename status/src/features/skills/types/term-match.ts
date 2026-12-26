import type { MatchReason } from "@/features/skills/types/match-reason";

export interface TermMatch {
  readonly termId: string;
  readonly reason: MatchReason;
  readonly via: string | null;
  readonly evidence: readonly string[];
}
