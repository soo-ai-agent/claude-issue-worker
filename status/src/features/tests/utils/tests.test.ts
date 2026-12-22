import { describe, expect, it } from "vitest";

import { TestVerdict } from "@/features/tests/types/tests";
import { captureTitle, commentOfRun, durationText, prOfTestRun, testRows, verdictCounts, verdictOfComment } from "@/features/tests/utils/tests";
import type { Comment, WorkflowRun } from "@/types/github";

function run(over: Partial<WorkflowRun>): WorkflowRun {
  return {
    id: 1, display_title: "claude-test PR #12", status: "completed", conclusion: "success",
    run_started_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:03:20Z", ...over,
  } as WorkflowRun;
}

function comment(body: string, created_at: string): Comment {
  return { id: 1, body: body, created_at: created_at } as Comment;
}

describe("tests", () => {
  it("실행 제목에서 PR 번호를 읽는다", () => {
    expect(prOfTestRun(run({}))).toBe(12);
    expect(prOfTestRun(run({ display_title: "claude-test" }))).toBeNull();
  });

  it("코멘트 제목 줄로 판정한다", () => {
    expect(verdictOfComment(comment("## 🧪 Claude 테스트 — ❌ 실패 (1/3)\n본문 ✅ 통과", ""))).toBe(TestVerdict.FAILED);
    expect(verdictOfComment(comment("## 🧪 Claude 테스트 — ⚠️ 판정 없음", ""))).toBe(TestVerdict.NONE);
  });

  it("숨은 표시로 짝짓고, 없으면 실행 시간 안의 표시 없는 코멘트로 짝짓는다", () => {
    const marked = comment("✅ 통과\n<!-- claude-run:2 -->", "2026-01-01T00:01:00Z");
    const old = comment("❌ 실패", "2026-01-01T00:02:00Z");
    expect(commentOfRun(run({ id: 2 }), [marked, old])).toBe(marked);
    // 다시 돌리면 같은 번호의 코멘트가 또 생긴다. 마지막 시도를 본다
    const rerun = comment("❌ 실패\n<!-- claude-run:2 -->", "2026-01-01T00:05:00Z");
    expect(commentOfRun(run({ id: 2 }), [marked, old, rerun])).toBe(rerun);
    expect(commentOfRun(run({ id: 3 }), [marked, old])).toBe(old);
    expect(commentOfRun(run({ id: 3, run_started_at: "2026-01-01T00:02:30Z" }), [marked, old])).toBeUndefined();
  });

  it("끝난 실행만 판정별로 센다", () => {
    const comments = new Map([[12, [comment("✅ 통과", "2026-01-01T00:01:00Z")]]]);
    const rows = testRows([run({}), run({ id: 2, status: "in_progress" })], comments);
    expect(rows[0].verdict).toBe(TestVerdict.PASSED);
    expect(verdictCounts(rows)[TestVerdict.PASSED]).toBe(1);
  });

  it("걸린 시간을 분과 초로 쓴다", () => {
    expect(durationText(run({}), 0)).toBe("3분 20초");
    expect(durationText(run({ status: "in_progress" }), Date.parse("2026-01-01T00:00:45Z"))).toBe("45초");
  });
});

it("캡처 경로의 폴더 이름을 읽기 쉬운 글로 바꾼다", () => {
  expect(captureTitle("cart-장바구니-화면에-제목이-보인다/test-finished-1.png")).toBe("cart 장바구니 화면에 제목이 보인다");
  expect(captureTitle("a/b-c/x.png")).toBe("b c");
  // 폴더 없이 올린 그림은 파일 이름만 보여 준다
  expect(captureTitle("result.png")).toBeNull();
});
