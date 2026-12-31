import type { NowLine } from "@/features/dashboard/utils/now";
import { expect, test } from "vitest";

import { makeAgoText, makeNowLine } from "./now";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import { Stage } from "@/features/dashboard/types/stage";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import type { Issue } from "@/types/github/issue";
import type { WorkflowRun } from "@/types/github/workflow-run";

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

const NO_GUIDES: Map<number, PersonGuideWithReason> = new Map<number, PersonGuideWithReason>();

test("열린 이슈 가운데 사람 확인, 병합 대기, 도는 중, 기다림 순으로 가장 급한 하나를 적는다", (): void => {
  const waiting: IssueCard = card(1, { progress: Progress.WAITING, stage: Stage.TEST });
  const running: IssueCard = card(3, {
    progress: Progress.RUNNING,
    stage: Stage.REVIEW,
    since: new Date().toISOString(),
  });
  const merge: IssueCard = card(4, { progress: Progress.WAITING, stage: Stage.MERGE });
  const person: IssueCard = card(5, {
    progress: Progress.NEEDS_PERSON,
    stage: Stage.PERSON,
    cause: PersonCause.HALTED,
  });

  expect(makeNowLine([waiting, running, merge, person], [], NO_GUIDES).label).toBe("사람 확인");
  expect(makeNowLine([waiting, running, merge], [], NO_GUIDES).label).toBe("병합 대기");
  const runningLine: NowLine = makeNowLine([waiting, running], [], NO_GUIDES);
  expect(runningLine.issueNumber).toBe(3);
  expect(runningLine.text).toContain("리뷰어 실행이 도는 중");
  expect(makeNowLine([waiting], [], NO_GUIDES).label).toBe("기다림");
});

test("사람이 봐야 하는 이슈는 코멘트에서 읽은 까닭을 적는다", (): void => {
  const person: IssueCard = card(5, {
    progress: Progress.NEEDS_PERSON,
    stage: Stage.PERSON,
    cause: PersonCause.HALTED,
  });
  const guide = {
    cause: PersonCause.TEST_ROUNDS,
    whatHappened: "테스트가 3번 통과하지 못해 멈췄어요.",
    steps: [],
    actions: [],
  };
  const guides = new Map([[5, { guide, reasonComment: null, reason: null }]]);

  expect(makeNowLine([person], [], guides).text).toBe("#5 이슈5 — 테스트가 3번 통과하지 못해 멈췄어요.");
});

test("답을 남겨 일꾼을 기다리는 이슈는 사람 확인이 아니라 기다림으로, 도는 일 뒤에 적는다", (): void => {
  const replied: IssueCard = card(5, {
    progress: Progress.NEEDS_PERSON,
    stage: Stage.PERSON,
    cause: PersonCause.HALTED,
  });
  const running: IssueCard = card(3, {
    progress: Progress.RUNNING,
    stage: Stage.REVIEW,
    since: new Date().toISOString(),
  });
  const guide = {
    cause: PersonCause.REPLIED,
    whatHappened: "답을 남겼어요. 일꾼이 다시 시작하기를 기다려요.",
    steps: [],
    actions: [],
  };
  const guides = new Map([[5, { guide, reasonComment: null, reason: null }]]);

  expect(makeNowLine([replied], [], guides).label).toBe("기다림");
  expect(makeNowLine([replied, running], [], guides).issueNumber).toBe(3);
});

test("맡은 이슈가 없으면 쉬는 중과 가장 최근에 끝난 역할 실행을 보인다", (): void => {
  const line: NowLine = makeNowLine(
    [],
    [
      run(".github/workflows/claude-dispatch.yml", "claude-dispatch", "2026-12-19T13:09:00Z"),
      run(".github/workflows/claude-test.yml", "claude-test PR #4", "2026-12-19T13:03:00Z"),
      run(".github/workflows/claude-review.yml", "claude-review PR #4", "2026-12-19T13:05:00Z"),
    ],
    NO_GUIDES,
  );
  expect(line.label).toBe("쉬는 중");
  expect(line.lastRunTexts?.join(" · ")).toContain("리뷰어 · PR #4 · 성공");
});

test("지난 시간은 한 시간이 넘으면 시간, 하루가 넘으면 날로 쓴다", (): void => {
  expect(makeAgoText(5)).toBe("5분 전");
  expect(makeAgoText(73)).toBe("1시간 전");
  expect(makeAgoText(60 * 50)).toBe("2일 전");
});
