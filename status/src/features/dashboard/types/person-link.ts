import type { ToCommentState } from "@/features/dashboard/types/to-comment-state";

export interface PersonLink {
  label: string;
  path: string;
  state: ToCommentState | null;
}
