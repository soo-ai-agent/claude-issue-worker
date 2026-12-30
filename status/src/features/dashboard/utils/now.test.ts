import { expect, test } from "vitest";

import { makeAgoText, makeNowLines } from "./now";
import { Stage, type IssueCard, PersonCause, Progress } from "@/features/dashboard/types";
import type { Issue, WorkflowRun } from "@/types/github";

function card(number: number, state: IssueCard["state"]): IssueCard {
  return { issue: { number, title: `이슈${number}` } as Issue, pullRequest: null, state };
}

function run(path: string, title: string, updatedAt: string): WorkflowRun {
  return {
    path,
    display_title: title,
    status: "completed",
    conclusion: "success",
    updated_at: updatedAt,
  } as WorkflowRun;
}

test("열린 이슈를 사람 확인, 병합 대기, 도는 중, 기다림 순으로 보이고 닫힌 이슈는 뺀다", () => {
  const lines = makeNowLines(
    [
      card(1, { progress: Progress.WAITING, stage: Stage.TEST }),
      card(2, { progress: Progress.WAITING, stage: Stage.CLOSED }),
      card(3, { progress: Progress.RUNNING, stage: Stage.REVIEW, since: new Date().toISOString() }),
      card(4, { progress: Progress.WAITING, stage: Stage.MERGE }),
      card(5, { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause: PersonCause.HALTED }),
    ],
    [],
  );
  expect(lines.map((line) => line.issueNumber)).toEqual([5, 4, 3, 1]);
  expect(lines.map((line) => line.label)).toEqual(["사람 확인", "병합 대기", "도는 중", "기다림"]);
  expect(lines[2].text).toContain("리뷰어 실행이 도는 중");
});

test("맡은 이슈가 없으면 쉬는 중과 가장 최근에 끝난 역할 실행을 보인다", () => {
  const lines = makeNowLines(
    [],
    [
      run(".github/workflows/claude-dispatch.yml", "claude-dispatch", "2026-12-19T13:09:00Z"),
      run(".github/workflows/claude-test.yml", "claude-test PR #4", "2026-12-19T13:03:00Z"),
      run(".github/workflows/claude-review.yml", "claude-review PR #4", "2026-12-19T13:05:00Z"),
    ],
  );
  expect(lines).toHaveLength(1);
  expect(lines[0].label).toBe("쉬는 중");
  expect(lines[0].lastRunTexts?.join(" · ")).toContain("리뷰어 · PR #4 · 성공");
});

test("지난 시간은 한 시간이 넘으면 시간, 하루가 넘으면 날로 쓴다", () => {
  expect(makeAgoText(5)).toBe("5분 전");
  expect(makeAgoText(73)).toBe("1시간 전");
  expect(makeAgoText(60 * 50)).toBe("2일 전");
});
