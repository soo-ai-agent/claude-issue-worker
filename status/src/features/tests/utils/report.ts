import type { TestReport } from "@/features/tests/types/test-report";
import type { Comment } from "@/types/github/comment";

/** 결과 코멘트(오래된 것부터)를 최근 것부터의 보고로 바꿉니다. 첫 줄은 제목, 나머지는 본문이에요. */
export function reportsOf(comments: readonly Comment[]): TestReport[] {
  return comments.toReversed().map((comment: Comment): TestReport => {
    const [headline = "", ...lines]: string[] = comment.body.trim().split("\n");
    return { id: comment.id, htmlUrl: comment.html_url, createdAt: comment.created_at, headline: headline, rest: lines.join("\n").trim() };
  });
}
