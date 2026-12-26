import { expect, test } from "vitest";

import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { Progress } from "@/features/dashboard/types/progress";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineLane } from "@/features/dashboard/types/timeline-lane";
import { TimeUnit } from "@/features/dashboard/types/time-unit";
import { Actor } from "@/features/dashboard/types/actor";
import type { Issue } from "@/types/github/issue";
import type { PullRequest } from "@/types/github/pull-request";

import { getColumnStart, getDefaultUnit, getLaneName, groupNearEvents, makeTimelineLanes } from "./timeline-chart";

function event(at: string, numberText: string): TimelineEvent {
  return { time: at, numberText: numberText, actor: Actor.WORKER, text: "", url: "" };
}

test("PR 의 기록은 이슈의 줄에 들어가고, 번호 없는 기록은 엔진 줄에 모인다", () => {
  const issue: Issue = {
    number: 5, title: "로그인", state: "open", created_at: "", updated_at: "", html_url: "", body: "", labels: [],
  };
  const pullRequest: PullRequest = {
    number: 10, title: "", state: "open", html_url: "", updated_at: "", merged_at: null, draft: false, head: { ref: "", sha: "" }, base: { ref: "" }, labels: [],
  };
  const card: IssueCard = { issue: issue, pullRequest: pullRequest, state: { progress: Progress.WAITING, stage: Stage.TEST } };
  const events: TimelineEvent[] = [
    event("2026-12-18T03:00:00Z", "#10"),
    event("2026-12-18T01:00:00Z", "#5"),
    event("2026-12-18T02:00:00Z", ""),
    event("2026-12-18T00:00:00Z", "#3"),
  ];

  const lanes: TimelineLane[] = makeTimelineLanes(events, [card]);

  expect(lanes.map((lane: TimelineLane) => [lane.key, lane.events.length])).toEqual([["#3", 1], ["#5", 2], ["엔진", 1]]);
  expect(lanes[1].card).toBe(card);
});

test("칸의 시작은 정시와 자정으로 내린다", () => {
  const time: number = new Date(2026, 11, 18, 9, 45).getTime();
  expect(getColumnStart(time, TimeUnit.HOUR)).toBe(new Date(2026, 11, 18, 9).getTime());
  expect(getColumnStart(time, TimeUnit.DAY)).toBe(new Date(2026, 11, 18).getTime());
});

test("기록이 이틀 안이면 시간 단위, 넘으면 일 단위로 연다", () => {
  const now: number = new Date(2026, 11, 18).getTime();
  expect(getDefaultUnit(now - 3600000, now)).toBe(TimeUnit.HOUR);
  expect(getDefaultUnit(now - 3 * 24 * 3600000, now)).toBe(TimeUnit.DAY);
});

test("카드가 없는 번호의 기록이 PR 주소면 줄 이름을 'PR #N' 으로 적는다", () => {
  const pullComment: TimelineEvent = { ...event("2026-12-18T00:00:00Z", "#7"), url: "https://github.com/o/r/pull/7#issuecomment-1" };
  const issueComment: TimelineEvent = { ...event("2026-12-18T00:00:00Z", "#8"), url: "https://github.com/o/r/issues/8#issuecomment-2" };

  expect(getLaneName({ key: "#7", card: null, events: [pullComment] })).toBe("PR #7");
  expect(getLaneName({ key: "#8", card: null, events: [issueComment] })).toBe("#8");
  expect(getLaneName({ key: "엔진", card: null, events: [issueComment] })).toBe("엔진");
});

test("가까운 기록은 한 묶음이 되고, 묶음의 첫 기록에서 간격만큼 떨어지면 새 묶음이 된다", () => {
  const events: TimelineEvent[] = [
    event("2026-12-18T01:00:00Z", "#5"),
    event("2026-12-18T01:00:00Z", "#5"),
    event("2026-12-18T01:04:00Z", "#5"),
    event("2026-12-18T01:08:00Z", "#5"),
    event("2026-12-18T02:00:00Z", "#5"),
  ];

  const groups: TimelineEvent[][] = groupNearEvents(events, 5 * 60000);

  expect(groups.map((group: TimelineEvent[]) => group.length)).toEqual([3, 1, 1]);
  expect(groups[1][0].time).toBe("2026-12-18T01:08:00Z");
  expect(groupNearEvents([], 60000)).toEqual([]);
});
