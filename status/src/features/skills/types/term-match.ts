import { MatchReason } from "@/features/skills/types/match-reason";

export type TermMatch =
  | { termId: string; reason: MatchReason.ALWAYS }
  | { termId: string; reason: MatchReason.DETECTED; evidence: string[] }
  | { termId: string; reason: MatchReason.INHERITED; viaTermId: string };
