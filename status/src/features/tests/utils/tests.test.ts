import { describe, expect, it } from "vitest";

import {
  CaptureKind,
  getCaptureKind,
  findCaptureTitle,
  findRunComment,
  getFrameRatio,
  isCutInFrame,
  findCaptureStep,
  makeDurationText,
  findRunPr,
  makeTestRows,
  makeVerdictNote,
  countVerdicts,
  readCommentVerdict,
} from "@/features/tests/utils/tests";
import type { TestRow } from "@/features/tests/types/test-row";
import { TestVerdict } from "@/features/tests/types/test-verdict";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";

function makeRun(over: Partial<WorkflowRun>): WorkflowRun {
  return {
    id: 1,
    display_title: "claude-test PR #12",
    status: "completed",
    conclusion: "success",
    run_started_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:03:20Z",
    ...over,
  } as WorkflowRun;
}

function makeComment(body: string, created_at: string): Comment {
  return { id: 1, body, created_at } as Comment;
}

describe("tests", (): void => {
  it("실행 제목에서 PR 번호를 읽는다", (): void => {
    expect(findRunPr(makeRun({}))).toBe(12);
    expect(findRunPr(makeRun({ display_title: "claude-test" }))).toBeNull();
  });

  it("코멘트 제목 줄로 판정한다", (): void => {
    expect(readCommentVerdict(makeComment("## 🧪 Claude 테스트 — ❌ 실패 (1/3)\n본문 ✅ 통과", ""))).toBe(TestVerdict.FAILED);
    expect(readCommentVerdict(makeComment("## 🧪 Claude 테스트 — ⚠️ 판정 없음", ""))).toBe(TestVerdict.NONE);
  });

  it("숨은 표시로 짝짓고, 없으면 실행 시간 안의 표시 없는 코멘트로 짝짓는다", (): void => {
    const marked: Comment = makeComment("✅ 통과\n<!-- claude-run:2 -->", "2026-01-01T00:01:00Z");
    const old: Comment = makeComment("❌ 실패", "2026-01-01T00:02:00Z");
    expect(findRunComment(makeRun({ id: 2 }), [marked, old])).toBe(marked);
    const rerun: Comment = makeComment("❌ 실패\n<!-- claude-run:2 -->", "2026-01-01T00:05:00Z");
    expect(findRunComment(makeRun({ id: 2 }), [marked, old, rerun])).toBe(rerun);
    expect(findRunComment(makeRun({ id: 3 }), [marked, old])).toBe(old);
    expect(findRunComment(makeRun({ id: 3, run_started_at: "2026-01-01T00:02:30Z" }), [marked, old])).toBeUndefined();
  });

  it("끝난 실행만 판정별로 센다", (): void => {
    const comments: Map<number, Comment[]> = new Map([[12, [makeComment("✅ 통과", "2026-01-01T00:01:00Z")]]]);
    const rows: TestRow[] = makeTestRows([makeRun({}), makeRun({ id: 2, status: "in_progress" })], comments);
    expect(rows[0].verdict).toBe(TestVerdict.PASSED);
    expect(countVerdicts(rows)[TestVerdict.PASSED]).toBe(1);
  });

  it("실패한 실행은 보고에 적힌 실패한 테스트의 이름을, 이름이 없으면 통과하지 못한 완료 기준을, 그것도 없으면 판정의 풀이를 알린다", (): void => {
    const report: string = [
      "## 🧪 Claude 테스트 — ❌ 실패 (1/3)",
      "## 쓴 테스트",
      "| 테스트 이름 | 하는 일 | 결과 |",
      "|---|---|---|",
      "| 음수 수량을 거부한다 | -1 을 넣는다 → 오류를 본다 | ❌ 실패 — 오류 대신 합계가 나왔어요 |",
      "| 0 도 거부한다 | 0 을 넣는다 → 오류를 본다 | ❌ 실패 — 합계가 0원이 됐어요 |",
    ].join("\n");
    const oldReport: string = "## 🧪 Claude 테스트 — ❌ 실패 (1/3)\n## 쓴 테스트\n| 이름 | 하는 일 |";
    const time: string = "2026-01-01T00:01:00Z";
    const commentsByPr: Map<number, Comment[]> = new Map([
      [12, [makeComment(report, time)]],
      [13, [makeComment(oldReport, time)]],
    ]);
    const runs: WorkflowRun[] = [makeRun({}), makeRun({ display_title: "claude-test PR #13" })];
    const [named, unnamed] = makeTestRows(runs, commentsByPr);
    expect(makeVerdictNote(named)).toBe("실패한 테스트: 음수 수량을 거부한다 외 1개");
    expect(makeVerdictNote(unnamed)).toBe("일꾼이 고치고, 정한 횟수에 닿으면 멈춰요");
    const criteriaReport: Comment = makeComment(
      "## 🧪 Claude 테스트 — ❌ 실패 (1/3)\n\n## 완료 기준별 결과\n| 완료 기준 | 결과 | 어떻게 확인했나 |\n|---|---|---|\n| 음수 수량은 거부한다 | ❌ 실패 | 합계가 나왔어요 |\n\n## 쓴 테스트\n| 테스트 이름 | 하는 일 |\n|---|---|\n| 음수 | 넣는다 |",
      "2026-01-01T00:03:30Z",
    );
    const [old] = makeTestRows([makeRun({})], new Map([[12, [criteriaReport]]]));
    expect(makeVerdictNote(old)).toBe("통과하지 못한 것: 음수 수량은 거부한다");
  });

  it("걸린 시간을 분과 초로 쓴다", (): void => {
    expect(makeDurationText(makeRun({}), 0)).toBe("3분 20초");
    expect(makeDurationText(makeRun({ status: "in_progress" }), Date.parse("2026-01-01T00:00:45Z"))).toBe("45초");
  });
});

it("캡처 경로의 폴더 이름을 읽기 쉬운 글로 바꾼다", (): void => {
  expect(findCaptureTitle("cart-장바구니-화면에-제목이-보인다/test-finished-1.png")).toBe("cart 장바구니 화면에 제목이 보인다");
  expect(findCaptureTitle("a/b-c/x.png")).toBe("b c");
  expect(findCaptureTitle("result.png")).toBeNull();
});

it("캡처 폴더 이름으로 어느 테스트의 화면인지 찾는다", (): void => {
  const steps = [
    {
      name: "장바구니 화면에 담긴 상품의 전체 수량이 보인다",
      steps: "화면을 연다 → '담긴 상품: 3개' 글이 보이는지 본다",
    },
    {
      name: "장바구니 화면에 제목과 합계가 보인다",
      steps: "화면을 연다 → 제목과 합계가 보이는지 본다",
    },
  ];
  expect(findCaptureStep("cart-장바구니-화면에-제목과-합계가-보인다/test-finished-1.png", steps)?.steps).toBe("화면을 연다 → 제목과 합계가 보이는지 본다");
  expect(findCaptureStep("cart-장바구니-화면에-담긴-상품의-전체-수량이-보인다/test-finished-1.png", steps)?.name).toBe("장바구니 화면에 담긴 상품의 전체 수량이 보인다");
  expect(findCaptureStep("cart-장바구니-화면에-담긴-상품-a1b2c/x.png", steps)?.name).toBe("장바구니 화면에 담긴 상품의 전체 수량이 보인다");
  expect(findCaptureStep("login-로그인-화면/x.png", steps)).toBeNull();
  expect(findCaptureStep("result.png", steps)).toBeNull();
});

it("캡처를 실제 크기로 웹 화면과 모바일 화면으로 가른다", (): void => {
  expect(getCaptureKind(1280, 720)).toBe(CaptureKind.WEB);
  expect(getCaptureKind(1280, 4000)).toBe(CaptureKind.WEB);
  expect(getCaptureKind(390, 844)).toBe(CaptureKind.MOBILE);
  expect(getCaptureKind(390, 2600)).toBe(CaptureKind.MOBILE);
  expect(getCaptureKind(600, 601)).toBe(CaptureKind.MOBILE);
  expect(getCaptureKind(601, 900)).toBe(CaptureKind.WEB);
  expect(getCaptureKind(500, 300)).toBe(CaptureKind.WEB);
});

it("목록의 틀은 그림 비율 그대로이고 아주 긴 그림만 위쪽을 보인다", (): void => {
  expect(getFrameRatio(1280, 720)).toBeCloseTo(1280 / 720);
  expect(isCutInFrame(1280, 720)).toBe(false);
  expect(getFrameRatio(1280, 4000)).toBe(1);
  expect(isCutInFrame(1280, 4000)).toBe(true);
  expect(getFrameRatio(390, 844)).toBeCloseTo(390 / 844);
  expect(isCutInFrame(390, 844)).toBe(false);
  expect(getFrameRatio(390, 2600)).toBeCloseTo(9 / 20);
  expect(isCutInFrame(390, 2600)).toBe(true);
});
