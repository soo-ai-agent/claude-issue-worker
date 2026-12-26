import type { ToCommentState } from "@/features/dashboard/types/to-comment-state";

/** 사람이 할 일로 가는 버튼 모양의 링크 하나입니다. */
export interface PersonLink {
  readonly label: string;
  readonly path: string;
  // 이동하며 넘길 표시. 코멘트 칸으로 갈 때만 있다
  readonly state: ToCommentState | null;
}
