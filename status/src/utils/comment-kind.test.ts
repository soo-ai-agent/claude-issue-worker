import { expect, test } from "vitest";

import { getRepliesAfterStart, hasPersonReply, isReply, isRestartOrVerdict, isStopComment } from "./comment-kind";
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
    user: { login: "soo" },
  };
}

function createEngineComment(body: string, createdAt: string): Comment {
  return { ...createComment(body, createdAt), author_association: "NONE", user: { login: "github-actions[bot]" } };
}

test("엔진의 질문 뒤에 사람 코멘트가 있어야 답한 것으로 본다", (): void => {
  const ask: Comment = createEngineComment("❓ 착수 전에 확인할게요. ...", "2026-01-01T01:00:00Z");
  const answer: Comment = createComment("## 완료 기준\n- 된다", "2026-01-01T02:00:00Z");
  const result: Comment = createEngineComment("🤖 Claude 실행 결과 ...", "2026-01-01T03:00:00Z");
  expect(hasPersonReply([ask])).toBe(false);
  expect(hasPersonReply([ask, answer])).toBe(true);
  expect(hasPersonReply([answer, ask, result])).toBe(false);
});

test("저장소를 고칠 수 없는 사람의 코멘트는 답으로 세지 않는다", (): void => {
  const ask: Comment = createEngineComment("❓ 착수 전에 확인할게요. ...", "2026-01-01T01:00:00Z");
  const answer: Comment = createComment("저도 궁금해요", "2026-01-01T02:00:00Z");
  const outsiderAnswer = { ...answer, author_association: "NONE" };
  expect(hasPersonReply([ask, outsiderAnswer])).toBe(false);
});

test("마지막 착수나 질문 뒤에 달린 코멘트는 코드 수정 요청이 아니어도 모두 센다", (): void => {
  const before: Comment = createComment("앞의 답", "2026-01-01T00:00:00Z");
  const start: Comment = createEngineComment("🤖 착수했어요.", "2026-01-01T01:00:00Z");
  const ask: Comment = createEngineComment("❓ 착수 전에 확인할게요. ...", "2026-01-01T02:00:00Z");
  const request: Comment = createComment("✏️ 코드 수정 요청\n\n- 파일: `a.ts`", "2026-01-01T03:00:00Z");
  const plain: Comment = createComment("2번 할 일은 빼 주세요", "2026-01-01T04:00:00Z");
  const result: Comment = createEngineComment("🤖 Claude 실행 결과 ...", "2026-01-01T05:00:00Z");
  expect(getRepliesAfterStart([start, before, ask, request, result, plain])).toEqual([request, plain]);
});

test("쓰기 권한 목록을 받았으면 그 목록으로 가려, 읽기만 하는 협업자의 답은 세지 않는다", (): void => {
  const answer = { ...createComment("A 로 해 주세요", "2026-01-01T00:00:00Z"), author_association: "COLLABORATOR" };
  expect(isReply({ ...answer, isFromWriter: false })).toBe(false);
  expect(isReply({ ...answer, isFromWriter: true })).toBe(true);
  expect(isReply(answer)).toBe(true);
});

test("사람의 글은 엔진의 표식으로 시작해도 답이고, 착수나 질문의 기준점을 옮기지 않는다", (): void => {
  const start: Comment = createEngineComment("🤖 착수했어요.", "2026-01-01T01:00:00Z");
  const warning: Comment = createComment("⚠️ 2번 할 일은 빼 주세요", "2026-01-01T02:00:00Z");
  const fakeStart: Comment = createComment("🤖 착수 다시 해 주세요", "2026-01-01T03:00:00Z");
  expect(getRepliesAfterStart([start, warning, fakeStart])).toEqual([warning, fakeStart]);
});

test("사람이 엔진의 표시로 시작하는 글을 써도 멈춤이나 재시작으로 보지 않는다", (): void => {
  const time: string = "2026-01-01T00:00:00Z";
  expect(isStopComment(createComment("⚠️ 버튼 색도 바꿔 주세요", time))).toBe(false);
  expect(isRestartOrVerdict(createComment("🤖 착수했어요 라고 나와요", time))).toBe(false);
  expect(isStopComment(createEngineComment("⚠️ 작업이 끝까지 가지 못했어요.", time))).toBe(true);
});
