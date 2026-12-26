import { expect, test } from "vitest";

import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import type { Issue } from "@/types/github/issue";

import { makeHomeHeadline } from "./home";

function card(number: number, state: IssueCard["state"]): IssueCard {
  return { issue: { number: number, title: `이슈${number}` } as Issue, pullRequest: null, state: state };
}

const QUEUED: IssueCard = card(1, { progress: Progress.WAITING, stage: Stage.QUEUE });
const PERSON: IssueCard = card(2, { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause: PersonCause.NOT_STARTED });
const RUNNING: IssueCard = card(3, { progress: Progress.RUNNING, stage: Stage.WORK, since: "2026-12-21T00:00:00Z" });
const CLOSED: IssueCard = card(4, { progress: Progress.WAITING, stage: Stage.CLOSED });

test("꺼짐, 사람 확인, 도는 중, 대기, 쉼 순으로 먼저 걸리는 것을 고른다", () => {
  expect(makeHomeHeadline([QUEUED, RUNNING], false).text).toBe("자동화가 꺼져 있어 대기 중인 이슈 1개를 맡지 않아요.");
  expect(makeHomeHeadline([QUEUED, PERSON, RUNNING], true).label).toBe("사람 확인");
  expect(makeHomeHeadline([QUEUED, RUNNING], true).text).toBe("#3 이슈에서 일꾼 실행이 돌고 있어요.");
  expect(makeHomeHeadline([QUEUED], null).label).toBe("대기");
  expect(makeHomeHeadline([CLOSED], true).label).toBe("쉬는 중");
});
