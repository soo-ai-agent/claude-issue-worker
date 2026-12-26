import type { ToCommentState } from "@/features/dashboard/types/to-comment-state";

/** 답 하나를 고르는 버튼 모양의 링크입니다. */
export interface PersonLink {
  // 언제 고르나. 버튼 위에 적는다. 예: "괜찮아요"
  readonly when: string;
  // 버튼 글자. 누르면 하는 일. 예: "병합하러 가기"
  readonly label: string;
  // 누르면 어디로 가고 거기서 무엇을 하는지
  readonly note: string;
  readonly path: string;
  // 이동하며 넘길 표시. 코멘트 칸으로 갈 때만 있다
  readonly state: ToCommentState | null;
  // 테스트와 리뷰를 다시 돌리는 답. 이슈 화면은 링크 대신 그 자리에서 돌리는 버튼으로 그린다
  readonly isRerun: boolean;
}
