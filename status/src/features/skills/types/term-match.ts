import type { MatchReason } from "@/features/skills/types/match-reason";

export interface TermMatch {
  readonly termId: string;
  readonly reason: MatchReason;
  // INHERITED 면 어느 맞은 용어를 거쳐 왔는지
  readonly via: string | null;
  // DETECTED 면 맞은 근거(파일 경로, 의존성 이름). 화면에 이유로 보여 준다
  readonly evidence: readonly string[];
}
