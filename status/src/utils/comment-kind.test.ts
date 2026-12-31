import { expect, test } from "vitest";

import { getRepliesAfterStart, hasPersonReply } from "./comment-kind";
import type { Comment } from "@/types/github/comment";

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

test("엔진의 질문 뒤에 사람 코멘트가 있어야 답한 것으로 본다", (): void => {
  const ask: Comment = createComment("❓ 착수 전에 확인할게요. ...", "2026-01-01T01:00:00Z");
  const answer: Comment = createComment("## 완료 기준\n- 된다", "2026-01-01T02:00:00Z");
  const result: Comment = createComment("🤖 Claude 실행 결과 ...", "2026-01-01T03:00:00Z");
  expect(hasPersonReply([ask])).toBe(false);
  expect(hasPersonReply([ask, answer])).toBe(true);
  expect(hasPersonReply([answer, ask, result])).toBe(false);
});

test("저장소를 고칠 수 없는 사람의 코멘트는 답으로 세지 않는다", (): void => {
  const ask: Comment = createComment("❓ 착수 전에 확인할게요. ...", "2026-01-01T01:00:00Z");
  const answer: Comment = createComment("저도 궁금해요", "2026-01-01T02:00:00Z");
  const outsiderAnswer = { ...answer, author_association: "NONE" };
  expect(hasPersonReply([ask, outsiderAnswer])).toBe(false);
});

test("마지막 착수나 질문 뒤에 달린 코멘트는 코드 수정 요청이 아니어도 모두 센다", (): void => {
  const before: Comment = createComment("앞의 답", "2026-01-01T00:00:00Z");
  const start: Comment = createComment("🤖 착수했어요.", "2026-01-01T01:00:00Z");
  const ask: Comment = createComment("❓ 착수 전에 확인할게요. ...", "2026-01-01T02:00:00Z");
  const request: Comment = createComment("✏️ 코드 수정 요청\n\n- 파일: `a.ts`", "2026-01-01T03:00:00Z");
  const plain: Comment = createComment("2번 할 일은 빼 주세요", "2026-01-01T04:00:00Z");
  const result: Comment = createComment("🤖 Claude 실행 결과 ...", "2026-01-01T05:00:00Z");
  expect(getRepliesAfterStart([start, before, ask, request, result, plain])).toEqual([request, plain]);
});
