import type { HomeHeadline } from "@/features/dashboard/utils/home";
import { expect, test } from "vitest";

import { findInstallProblem, makeHomeHeadline } from "./home";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import { Stage } from "@/features/dashboard/types/stage";
import type { InstallCheck } from "@/lib/github/setup";
import type { Issue } from "@/types/github/issue";
import type { Workflow } from "@/types/github/workflow";
import type { WorkflowRun } from "@/types/github/workflow-run";

function card(number: number, state: IssueCard["state"]): IssueCard {
  return { issue: { number, title: `이슈${number}` } as Issue, pullRequest: null, state };
}

const QUEUED: IssueCard = card(1, { progress: Progress.WAITING, stage: Stage.QUEUE });
const PERSON: IssueCard = card(2, {
  progress: Progress.NEEDS_PERSON,
  stage: Stage.PERSON,
  cause: PersonCause.NOT_STARTED,
});
const RUNNING: IssueCard = card(3, {
  progress: Progress.RUNNING,
  stage: Stage.WORK,
  since: "2026-12-21T00:00:00Z",
});
const CLOSED: IssueCard = card(4, { progress: Progress.WAITING, stage: Stage.CLOSED });
const MERGE: IssueCard = card(5, { progress: Progress.WAITING, stage: Stage.MERGE });

test("꺼짐, 사람 확인, 도는 중, 대기, 쉼 순으로 먼저 걸리는 것을 고른다", (): void => {
  expect(makeHomeHeadline([QUEUED, RUNNING], [], false).text).toBe("자동화가 꺼져 있어 대기 중인 이슈 1개를 맡지 않아요.");
  expect(makeHomeHeadline([QUEUED, PERSON, RUNNING], [PERSON], true).label).toBe("사람 확인");
  expect(makeHomeHeadline([QUEUED, RUNNING], [], true).text).toBe("#3 이슈에서 일꾼 실행이 돌고 있어요.");
  expect(makeHomeHeadline([QUEUED], [], null).label).toBe("대기");
  expect(makeHomeHeadline([CLOSED], [], true).label).toBe("쉬는 중");
});

test("내가 할 일은 멈춘 이슈와 병합만 남은 이슈를 함께 세고, 도는 일이 있어도 먼저 알린다", (): void => {
  const both: HomeHeadline = makeHomeHeadline([PERSON, RUNNING, MERGE], [PERSON, MERGE], true);
  expect(both.label).toBe("사람 확인");
  expect(both.text).toBe("내가 할 일이 2개 있어요.");

  const mergeOnly: HomeHeadline = makeHomeHeadline([RUNNING, MERGE], [MERGE], true);
  expect(mergeOnly.label).toBe("병합 대기");
  expect(mergeOnly.text).toBe("내가 할 일이 1개 있어요.");
});

test("한도로 쉬는 이슈가 있어도 내가 할 일을 먼저 알린다", (): void => {
  const limited: IssueCard = card(6, { progress: Progress.LIMITED, stage: Stage.WORK });
  expect(makeHomeHeadline([limited, PERSON], [PERSON], true).label).toBe("사람 확인");
  expect(makeHomeHeadline([limited, QUEUED], [], true).label).toBe("한도 대기");
  // 「지금」 띠(now.ts)와 같은 차례다
  expect(makeHomeHeadline([limited, RUNNING], [], true).label).toBe("도는 중");
});

test("맡긴 이슈가 하나도 없으면 마쳤다고 하지 않고 첫 이슈를 맡기라고 한다", (): void => {
  expect(makeHomeHeadline([], [], true).text).toBe("아직 맡긴 이슈가 없어요. 첫 이슈를 맡겨 보세요.");
  expect(makeHomeHeadline([CLOSED], [], true).text).toBe("맡은 일을 모두 마쳤어요. 새 이슈를 맡겨 보세요.");
});

function workflow(file: string, state: string): Workflow {
  return { path: `.github/workflows/${file}`, state };
}

const REQUIRED_WORKFLOWS: Workflow[] = [workflow("claude-dispatch.yml", "active"), workflow("claude-work.yml", "active"), workflow("claude-review.yml", "active")];

function install(workflows: Workflow[], hasSecret: boolean | null): InstallCheck {
  return { workflows, hasSettings: true, hasLabel: true, hasSecret };
}

test("꼭 필요한 파일이 없을 때만 설치가 덜 됐다고 알리고, 꺼진 것과 선택 파일은 세지 않는다", (): void => {
  const withoutReview: Workflow[] = REQUIRED_WORKFLOWS.slice(0, 2);
  expect(findInstallProblem(install(withoutReview, true), [])).toBe("엔진을 돌리는 데 꼭 필요한 파일 1개가 없어요.");

  const dispatchOff: Workflow[] = [workflow("claude-dispatch.yml", "disabled_manually")];
  const turnedOff: Workflow[] = [...dispatchOff, ...REQUIRED_WORKFLOWS.slice(1)];
  expect(findInstallProblem(install(turnedOff, true), [])).toBeNull();
});

test("로그인 키가 보이지 않아도 일꾼이 한 번이라도 돌았으면 묻지 않는다", (): void => {
  const noSecret: InstallCheck = install(REQUIRED_WORKFLOWS, false);
  const dispatchRun: WorkflowRun = { path: ".github/workflows/claude-dispatch.yml" } as WorkflowRun;
  const workRun: WorkflowRun = { path: ".github/workflows/claude-work.yml" } as WorkflowRun;

  expect(findInstallProblem(noSecret, [dispatchRun])).toContain("Claude 로그인 키");
  expect(findInstallProblem(noSecret, [workRun])).toBeNull();
  expect(findInstallProblem(install(REQUIRED_WORKFLOWS, null), [])).toBeNull();
});
