import type { TestReport } from "@/features/tests/types/test-report";
import type { Comment } from "@/types/github/comment";

export function makeTestReports(comments: Comment[]): TestReport[] {
  return comments.toReversed().map((comment): TestReport => {
    const [headline = "", ...lines] = comment.body.trim().split("\n");
    return {
      id: comment.id,
      htmlUrl: comment.html_url,
      createdAt: comment.created_at,
      headline,
      body: lines.join("\n").trim(),
    };
  });
}
