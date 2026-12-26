import type { ToCommentState } from "@/features/dashboard/types/to-comment-state";

export interface PersonLink {
  readonly label: string;
  readonly path: string;
  readonly state: ToCommentState | null;
}
