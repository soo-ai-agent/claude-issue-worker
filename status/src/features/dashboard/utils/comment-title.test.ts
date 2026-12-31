import { expect, test } from "vitest";

import { makeCommentTitle } from "./comment-title";

test("일꾼 보고 제목의 노드 이름을 쉬운 말로 바꾸고 끝의 : 를 뺀다", (): void => {
  expect(makeCommentTitle("🤖 Claude 실행 결과 (노드: code):")).toBe("🤖 일꾼 작업 보고");
  expect(makeCommentTitle("🤖 Claude 실행 결과 [A1] (노드: fix):")).toBe("🤖 일꾼 고친 뒤 보고 [A1]");
  expect(makeCommentTitle("🤖 Claude 실행 결과 (노드: docs):")).toBe("🤖 일꾼 작업 보고 (docs)");
});

test("병합 관문 방식과 제목 표시를 쉬운 말로 바꾼다", (): void => {
  expect(makeCommentTitle("## 🚦 병합 관문 (observe)")).toBe("🚦 병합 관문 (관찰만)");
  expect(makeCommentTitle("## 🔍 리뷰: 통과")).toBe("🔍 리뷰: 통과");
});
