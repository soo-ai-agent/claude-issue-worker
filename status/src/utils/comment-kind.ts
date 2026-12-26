import type { Comment } from "@/types/github/comment";

// Eval 도 "## 🧪 Eval" 코멘트를 남기므로 엔진처럼 전체 제목으로 가린다
export const TEST_START: string = "## 🧪 Claude 테스트";

// 엔진이 남기는 코멘트의 첫머리. 이것으로 시작하지 않으면 사람이 쓴 코멘트로 본다
const AGENT_COMMENT_STARTS: readonly string[] = [
  "📝", "📋", "🧭", "📡", "🤖", "❓", "## 🧪", "## 🔍", "⚠️", "⏸", "▶️", "## 🛠", "## 🚦",
];
// 엔진(dispatch)이 사람의 답을 세는 기준점: "착수했어요" 와 "확인할게요"
const DISPATCH_ASK_STARTS: readonly string[] = ["🤖 착수", "❓"];

export function isPersonComment(comment: Comment): boolean {
  return !AGENT_COMMENT_STARTS.some((start: string) => comment.body.startsWith(start));
}

/**
 * 마지막 "착수했어요" 나 "확인할게요" 뒤에 사람이 답했는지 돌려줍니다. 엔진은 답이 있으면 다시 착수합니다.
 *
 * @param comments - 이슈 코멘트. 오래된 것부터.
 * @returns 기준점 뒤에 사람 코멘트가 있으면 true.
 */
export function humanReplied(comments: readonly Comment[]): boolean {
  const lastAsk: number = comments.findLastIndex((comment: Comment) =>
    DISPATCH_ASK_STARTS.some((start: string) => comment.body.startsWith(start)));
  return comments.slice(lastAsk + 1).some(isPersonComment);
}

export function isTestComment(comment: Comment): boolean {
  return comment.body.startsWith(TEST_START);
}
