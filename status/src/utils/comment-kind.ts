import type { Comment } from "@/types/github/comment";

// Eval 도 「## 🧪 Eval」 코멘트를 남기므로 제목 전체로 가린다
export const TEST_START: string = "## 🧪 Claude 테스트";

const AGENT_COMMENT_STARTS: readonly string[] = [
  "📝", "📋", "🧭", "📡", "🤖", "❓", "## 🧪", "## 🔍", "⚠️", "⏸", "▶️", "## 🛠", "## 🚦",
];
const DISPATCH_ASK_STARTS: readonly string[] = ["🤖 착수", "❓"];

export function isPersonComment(comment: Comment): boolean {
  return !AGENT_COMMENT_STARTS.some((start: string) => comment.body.startsWith(start));
}

export function humanReplied(comments: readonly Comment[]): boolean {
  const lastAsk: number = comments.findLastIndex((comment: Comment) =>
    DISPATCH_ASK_STARTS.some((start: string) => comment.body.startsWith(start)));
  return comments.slice(lastAsk + 1).some(isPersonComment);
}

export function isTestComment(comment: Comment): boolean {
  return comment.body.startsWith(TEST_START);
}
