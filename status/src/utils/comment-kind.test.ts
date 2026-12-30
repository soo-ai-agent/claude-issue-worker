import { expect, test } from "vitest";

import { hasPersonReply } from "./comment-kind";
import type { Comment } from "@/types/github";

function createComment(body: string, createdAt: string): Comment {
  return {
    id: 1,
    body,
    created_at: createdAt,
    updated_at: createdAt,
    html_url: `https://example.invalid/${createdAt}`,
    issue_url: "https://example.invalid/issues/10",
    author_association: "OWNER",
  };
}

test("엔진의 질문 뒤에 사람 코멘트가 있어야 답한 것으로 본다", () => {
  const ask = createComment("❓ 착수 전에 확인할게요. ...", "2026-01-01T01:00:00Z");
  const answer = createComment("## 완료 기준\n- 된다", "2026-01-01T02:00:00Z");
  const result = createComment("🤖 Claude 실행 결과 ...", "2026-01-01T03:00:00Z");
  expect(hasPersonReply([ask])).toBe(false);
  expect(hasPersonReply([ask, answer])).toBe(true);
  expect(hasPersonReply([answer, ask, result])).toBe(false);
});

test("저장소를 고칠 수 없는 사람의 코멘트는 답으로 세지 않는다", () => {
  const ask = createComment("❓ 착수 전에 확인할게요. ...", "2026-01-01T01:00:00Z");
  const answer = createComment("저도 궁금해요", "2026-01-01T02:00:00Z");
  const outsiderAnswer = { ...answer, author_association: "NONE" };
  expect(hasPersonReply([ask, outsiderAnswer])).toBe(false);
});
