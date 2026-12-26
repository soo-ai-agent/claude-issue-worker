import type { RepoCandidate } from "@/features/skills/types/repo-candidate";

export interface RankedCandidate extends RepoCandidate {
  // 이름에 skill 이 들었거나 지금 연결된 저장소. 목록 앞에 둔다
  readonly isLikely: boolean;
  readonly isConnected: boolean;
}
