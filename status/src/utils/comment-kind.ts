import type { Comment } from "@/types/github/comment";

// Eval 도 「## 🧪 Eval」 코멘트를 남기므로 제목 전체로 가린다
export const TEST_COMMENT_START: string = "## 🧪 Claude 테스트";

const ENGINE_COMMENT_STARTS: readonly string[] = [
  "📝", "📋", "🧭", "📡", "🤖", "❓", "## 🧪", "## 🔍", "⚠️", "⏸", "▶️", "## 🛠", "## 🚦",
];
const DISPATCH_COMMENT_STARTS: readonly string[] = ["🤖 착수", "❓"];

export function isPersonComment(comment: Comment): boolean {
  return !ENGINE_COMMENT_STARTS.some((start: string) => comment.body.startsWith(start));
}

export function hasPersonReply(comments: readonly Comment[]): boolean {
  const lastDispatchIndex: number = comments.findLastIndex((comment: Comment) =>
    DISPATCH_COMMENT_STARTS.some((start: string) => comment.body.startsWith(start)));
  return comments.slice(lastDispatchIndex + 1).some(isPersonComment);
}

export function isTestComment(comment: Comment): boolean {
  return comment.body.startsWith(TEST_COMMENT_START);
}
