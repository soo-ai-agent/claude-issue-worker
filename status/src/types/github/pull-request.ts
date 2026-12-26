import type { BranchRef } from "@/types/github/branch-ref";
import type { HeadRef } from "@/types/github/head-ref";
import type { Label } from "@/types/github/label";

export interface PullRequest {
  readonly number: number;
  readonly title: string;
  readonly state: string;
  readonly html_url: string;
  readonly updated_at: string;
  // 병합되지 않은 PR 은 GitHub 이 null 로 보낸다
  readonly merged_at: string | null;
  readonly draft: boolean;
  // PR 하나를 읽을 때만 온다. GitHub 이 아직 계산하지 못했으면 null 이다
  readonly mergeable?: boolean | null;
  readonly head: HeadRef;
  readonly base: BranchRef;
  readonly labels: readonly Label[];
}
