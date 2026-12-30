import { expect, test } from "vitest";

import { makeHomeHeadline } from "./home";
import { Stage, type IssueCard, PersonCause, Progress } from "@/features/dashboard/types";
import type { Issue } from "@/types/github";

function card(number: number, state: IssueCard["state"]): IssueCard {
  return { issue: { number, title: `이슈${number}` } as Issue, pullRequest: null, state };
}

const QUEUED = card(1, { progress: Progress.WAITING, stage: Stage.QUEUE });
const PERSON = card(2, {
  progress: Progress.NEEDS_PERSON,
  stage: Stage.PERSON,
  cause: PersonCause.NOT_STARTED,
});
const RUNNING = card(3, {
  progress: Progress.RUNNING,
  stage: Stage.WORK,
  since: "2026-12-21T00:00:00Z",
});
const CLOSED = card(4, { progress: Progress.WAITING, stage: Stage.CLOSED });
const MERGE = card(5, { progress: Progress.WAITING, stage: Stage.MERGE });

test("꺼짐, 사람 확인, 도는 중, 대기, 쉼 순으로 먼저 걸리는 것을 고른다", () => {
  expect(makeHomeHeadline([QUEUED, RUNNING], false).text).toBe(
    "자동화가 꺼져 있어 대기 중인 이슈 1개를 맡지 않아요.",
  );
  expect(makeHomeHeadline([QUEUED, PERSON, RUNNING], true).label).toBe("사람 확인");
  expect(makeHomeHeadline([QUEUED, RUNNING], true).text).toBe(
    "#3 이슈에서 일꾼 실행이 돌고 있어요.",
  );
  expect(makeHomeHeadline([QUEUED], null).label).toBe("대기");
  expect(makeHomeHeadline([CLOSED], true).label).toBe("쉬는 중");
});

test("내가 할 일은 멈춘 이슈와 병합만 남은 이슈를 함께 세고, 도는 일이 있어도 먼저 알린다", () => {
  const both = makeHomeHeadline([PERSON, RUNNING, MERGE], true);
  expect(both.label).toBe("사람 확인");
  expect(both.text).toBe("내가 할 일이 2개 있어요.");

  const mergeOnly = makeHomeHeadline([RUNNING, MERGE], true);
  expect(mergeOnly.label).toBe("병합 대기");
  expect(mergeOnly.text).toBe("내가 할 일이 1개 있어요.");
});
