/** 코멘트를 적는 답(부탁 카드)으로 왔다는 표시입니다. 이동할 때 함께 넘기고, 코멘트 칸(CommentForm)이 이 값을 보고 그 칸으로 내려가요. */
export interface ToCommentState {
  readonly toComment: true;
}
