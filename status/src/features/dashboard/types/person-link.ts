import type { ToCommentState } from "@/features/dashboard/types/to-comment-state";

/** 답 하나를 고르는 버튼 모양의 링크입니다. */
export interface PersonLink {
  readonly label: string;
  // 누르면 어디로 가고 거기서 무엇을 하는지
  readonly note: string;
  readonly path: string;
  // 이동하며 넘길 표시. 코멘트 칸으로 갈 때만 있다
  readonly state: ToCommentState | null;
  // 테스트와 리뷰를 다시 돌리는 답. 이슈 화면은 링크 대신 그 자리에서 돌리는 버튼으로 그린다
  readonly isRerun: boolean;
}
