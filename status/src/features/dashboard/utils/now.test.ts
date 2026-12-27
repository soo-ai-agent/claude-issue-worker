import { expect, test } from "vitest";

import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { Progress } from "@/features/dashboard/types/progress";
import type { Issue } from "@/types/github/issue";
import type { WorkflowRun } from "@/types/github/workflow-run";

import { makeAgoText, makeNowLines } from "./now";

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

test("열린 이슈를 도는 중, 사람 확인, 기다림 순으로 보이고 닫힌 이슈는 뺀다", () => {
  const lines = makeNowLines(
    [
      card(1, { progress: Progress.WAITING, stage: Stage.TEST }),
      card(2, { progress: Progress.WAITING, stage: Stage.CLOSED }),
      card(3, { progress: Progress.RUNNING, stage: Stage.REVIEW, since: new Date().toISOString() }),
    ],
    [],
  );
  expect(lines.map((line) => line.issueNumber)).toEqual([3, 1]);
  expect(lines[0].text).toContain("리뷰어 실행이 도는 중");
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
