import type { TestReport } from "@/features/tests/types/test-report";
import type { Comment } from "@/types/github/comment";

export function reportsOf(comments: readonly Comment[]): TestReport[] {
  return comments.toReversed().map((comment: Comment): TestReport => {
    const [headline = "", ...lines]: string[] = comment.body.trim().split("\n");
    return { id: comment.id, htmlUrl: comment.html_url, createdAt: comment.created_at, headline: headline, rest: lines.join("\n").trim() };
  });
}
