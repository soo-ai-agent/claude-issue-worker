import { expect, test } from "vitest";

import { getColumnStart, getDefaultUnit, getLaneName, groupNearEvents, makeTimelineLanes } from "./timeline-chart";
import { makeRepositoryTimelineEvents } from "./timeline-events";
import { Actor } from "@/features/dashboard/types/actor";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { Progress } from "@/features/dashboard/types/progress";
import { Stage } from "@/features/dashboard/types/stage";
import { TimeUnit } from "@/features/dashboard/types/time-unit";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineLane } from "@/features/dashboard/types/timeline-lane";
import type { Comment } from "@/types/github/comment";
import type { Issue } from "@/types/github/issue";
import type { PullRequest } from "@/types/github/pull-request";
import type { WorkflowRun } from "@/types/github/workflow-run";

function event(at: string, numberText: string): TimelineEvent {
  return { time: at, numberText, isPullRequest: false, actor: Actor.WORKER, text: "", url: "" };
}

test("PR 의 기록은 이슈의 줄에 들어가고, 번호 없는 기록은 엔진 줄에 모인다", (): void => {
  const issue: Issue = {
    number: 5,
    title: "로그인",
    state: "open",
    created_at: "",
    updated_at: "",
    html_url: "",
    body: "",
    labels: [],
  };
  const pullRequest: PullRequest = {
    number: 10,
    title: "",
    state: "open",
    html_url: "",
    updated_at: "",
    merged_at: null,
    draft: false,
    head: { ref: "", sha: "" },
    base: { ref: "" },
    labels: [],
  };
  const card: IssueCard = {
    issue,
    pullRequest,
    state: { progress: Progress.WAITING, stage: Stage.TEST },
  };
  const events: TimelineEvent[] = [event("2026-12-18T03:00:00Z", "#10"), event("2026-12-18T01:00:00Z", "#5"), event("2026-12-18T02:00:00Z", ""), event("2026-12-18T00:00:00Z", "#3")];

  const lanes: TimelineLane[] = makeTimelineLanes(events, [card]);

  expect(lanes.map((lane: TimelineLane): (string | number)[] => [lane.key, lane.events.length])).toEqual([
    ["#3", 1],
    ["#5", 2],
    ["엔진", 1],
  ]);
  expect(lanes[1].card).toBe(card);
});

test("칸의 시작은 정시와 자정으로 내린다", (): void => {
  const time: number = new Date(2026, 11, 18, 9, 45).getTime();
  expect(getColumnStart(time, TimeUnit.HOUR)).toBe(new Date(2026, 11, 18, 9).getTime());
  expect(getColumnStart(time, TimeUnit.DAY)).toBe(new Date(2026, 11, 18).getTime());
});

test("기록이 이틀 안이면 시간 단위, 넘으면 일 단위로 연다", (): void => {
  const now: number = new Date(2026, 11, 18).getTime();
  expect(getDefaultUnit(now - 3600000, now)).toBe(TimeUnit.HOUR);
  expect(getDefaultUnit(now - 3 * 24 * 3600000, now)).toBe(TimeUnit.DAY);
});

test("카드가 없는 번호의 줄에 PR 의 기록이 하나라도 있으면 줄 이름을 'PR #N' 으로 적는다", (): void => {
  const issueEvent: TimelineEvent = event("2026-12-18T00:00:00Z", "#7");
  const pullEvent: TimelineEvent = { ...issueEvent, isPullRequest: true };

  expect(getLaneName({ key: "#7", card: null, events: [issueEvent, pullEvent] })).toBe("PR #7");
  expect(getLaneName({ key: "#7", card: null, events: [issueEvent] })).toBe("#7");
  expect(getLaneName({ key: "엔진", card: null, events: [issueEvent] })).toBe("엔진");
});

test("실패한 실행, 라벨, 코멘트 가운데 하나만 남은 PR 의 줄도 'PR #N' 으로 적는다", (): void => {
  const failedRun: WorkflowRun = {
    id: 1,
    name: "",
    path: ".github/workflows/claude-test.yml",
    display_title: "claude-test PR #10",
    status: "completed",
    conclusion: "failure",
    run_started_at: "2026-12-18T00:00:00Z",
    updated_at: "2026-12-18T00:01:00Z",
    html_url: "https://github.com/o/r/actions/runs/1",
  };
  const pullRequestIssue = { number: 11, pull_request: {} };
  const labeled = { event: "labeled", created_at: "2026-12-18T00:02:00Z" };
  const comment: Comment = {
    id: 1,
    body: "",
    created_at: "2026-12-18T00:04:00Z",
    updated_at: "",
    html_url: "https://github.com/o/r/pull/12#issuecomment-1",
    issue_url: "https://api.github.com/repos/o/r/issues/12",
    author_association: "NONE",
  };
  const events: TimelineEvent[] = makeRepositoryTimelineEvents({
    board: { issues: [], pullRequests: [], runs: [failedRun], repliedIssueNumbers: [] },
    labelEvents: [
      { ...labeled, label: { name: "claude-testing" }, issue: pullRequestIssue },
      { ...labeled, label: { name: "claude" }, issue: { number: 5 } },
    ],
    comments: [comment],
    branchCommits: [],
  });

  expect(makeTimelineLanes(events, []).map(getLaneName)).toEqual(["PR #10", "PR #11", "#5", "PR #12"]);
});

test("가까운 기록은 한 묶음이 되고, 묶음의 첫 기록에서 간격만큼 떨어지면 새 묶음이 된다", (): void => {
  const events: TimelineEvent[] = [
    event("2026-12-18T01:00:00Z", "#5"),
    event("2026-12-18T01:00:00Z", "#5"),
    event("2026-12-18T01:04:00Z", "#5"),
    event("2026-12-18T01:08:00Z", "#5"),
    event("2026-12-18T02:00:00Z", "#5"),
  ];

  const groups: TimelineEvent[][] = groupNearEvents(events, 5 * 60000);

  expect(groups.map((group: readonly TimelineEvent[]): number => group.length)).toEqual([3, 1, 1]);
  expect(groups[1][0].time).toBe("2026-12-18T01:08:00Z");
  expect(groupNearEvents([], 60000)).toEqual([]);
});
