import { describe, expect, it } from "vitest";

import { TestVerdict } from "@/features/tests/types/test-verdict";
import { CaptureKind, captureKindOf, captureTitle, commentOfRun, frameRatioOf, isCutInFrame, stepOfCapture, testStepsOf, durationText, prOfTestRun, testRows, verdictCounts, verdictOfComment } from "@/features/tests/utils/tests";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";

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

const REPORT: string = [
  "## 완료 기준별 결과", "| 완료 기준 | 결과 | 어떻게 확인했나 |", "|---|---|---|", "| 글이 보인다 | ✅ 통과 | 확인했어요 |",
  "## 쓴 테스트", "| 테스트 이름 | 하는 일 |", "|---|---|",
  "| 장바구니 화면에 담긴 상품의 전체 수량이 보인다 | 화면을 연다 → '담긴 상품: 3개' 글이 보이는지 본다 |",
  "| `장바구니 화면에 제목과 합계가 보인다` | 화면을 연다 → 제목과 합계가 보이는지 본다 |",
  "", "- 자세한 내용", "## 실행한 명령과 결과", "| 다른 표 | 값 |",
].join("\n");

it("보고의 「쓴 테스트」 표에서 테스트가 하는 일을 읽는다", () => {
  expect(testStepsOf(REPORT)).toEqual([
    { name: "장바구니 화면에 담긴 상품의 전체 수량이 보인다", steps: "화면을 연다 → '담긴 상품: 3개' 글이 보이는지 본다" },
    { name: "장바구니 화면에 제목과 합계가 보인다", steps: "화면을 연다 → 제목과 합계가 보이는지 본다" },
  ]);
  // 표가 없는 예전 보고
  expect(testStepsOf("## 쓴 테스트\n- 하나를 더했어요\n## 실패 원인\n없음")).toEqual([]);
  expect(testStepsOf("")).toEqual([]);
});

it("캡처 폴더 이름으로 어느 테스트의 화면인지 찾는다", () => {
  const steps = testStepsOf(REPORT);
  expect(stepOfCapture("cart-장바구니-화면에-제목과-합계가-보인다/test-finished-1.png", steps)?.steps).toBe("화면을 연다 → 제목과 합계가 보이는지 본다");
  expect(stepOfCapture("cart-장바구니-화면에-담긴-상품의-전체-수량이-보인다/test-finished-1.png", steps)?.name).toBe("장바구니 화면에 담긴 상품의 전체 수량이 보인다");
  // 도구가 긴 이름을 잘라도 앞부분으로 찾는다
  expect(stepOfCapture("cart-장바구니-화면에-담긴-상품-a1b2c/x.png", steps)?.name).toBe("장바구니 화면에 담긴 상품의 전체 수량이 보인다");
  // 겹치는 것이 거의 없으면 모른다고 한다
  expect(stepOfCapture("login-로그인-화면/x.png", steps)).toBeNull();
  expect(stepOfCapture("result.png", steps)).toBeNull();
});

it("캡처를 실제 크기로 웹 화면과 모바일 화면으로 가른다", () => {
  expect(captureKindOf(1280, 720)).toBe(CaptureKind.WEB);
  // 폭이 넓으면 세로로 길어도 웹 화면의 전체 캡처다
  expect(captureKindOf(1280, 4000)).toBe(CaptureKind.WEB);
  expect(captureKindOf(390, 844)).toBe(CaptureKind.MOBILE);
  expect(captureKindOf(390, 2600)).toBe(CaptureKind.MOBILE);
  expect(captureKindOf(600, 601)).toBe(CaptureKind.MOBILE);
  expect(captureKindOf(601, 900)).toBe(CaptureKind.WEB);
  // 가로로 누운 좁은 그림은 웹 화면
  expect(captureKindOf(500, 300)).toBe(CaptureKind.WEB);
});

it("목록의 틀은 그림 비율 그대로이고 아주 긴 그림만 위쪽을 보인다", () => {
  expect(frameRatioOf(1280, 720)).toBeCloseTo(1280 / 720);
  expect(isCutInFrame(1280, 720)).toBe(false);
  expect(frameRatioOf(1280, 4000)).toBe(1);
  expect(isCutInFrame(1280, 4000)).toBe(true);
  expect(frameRatioOf(390, 844)).toBeCloseTo(390 / 844);
  expect(isCutInFrame(390, 844)).toBe(false);
  expect(frameRatioOf(390, 2600)).toBeCloseTo(9 / 20);
  expect(isCutInFrame(390, 2600)).toBe(true);
});
