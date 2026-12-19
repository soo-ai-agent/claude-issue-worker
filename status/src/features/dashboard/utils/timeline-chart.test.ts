import { expect, test } from "vitest";

import { type IssueCard, Progress, Stage } from "@/features/dashboard/types/stage";
import { Actor, type TimelineEvent, type TimelineLane, TimeUnit } from "@/features/dashboard/types/timeline-event";
import type { Issue, PullRequest } from "@/types/github";

import { columnStart, defaultUnit, timelineLanes } from "./timeline-chart";

function event(at: string, numberText: string): TimelineEvent {
  return { at: at, numberText: numberText, actor: Actor.WORKER, text: "", url: "" };
}

test("PR 의 기록은 이슈의 줄에 들어가고, 번호 없는 기록은 엔진 줄에 모인다", () => {
  const issue: Issue = {
    number: 5, title: "로그인", state: "open", created_at: "", updated_at: "", html_url: "", body: "", labels: [],
  };
  const pullRequest: PullRequest = {
    number: 10, title: "", state: "open", html_url: "", merged_at: null, draft: false, head: { ref: "", sha: "" }, base: { ref: "" }, labels: [],
  };
  const card: IssueCard = { issue: issue, pullRequest: pullRequest, state: { progress: Progress.WAITING, stage: Stage.TEST } };
  const events: TimelineEvent[] = [
    event("2026-12-18T03:00:00Z", "#10"),
    event("2026-12-18T01:00:00Z", "#5"),
    event("2026-12-18T02:00:00Z", ""),
    event("2026-12-18T00:00:00Z", "#3"),
  ];

  const lanes: TimelineLane[] = timelineLanes(events, [card]);

  expect(lanes.map((lane: TimelineLane) => [lane.key, lane.events.length])).toEqual([["#3", 1], ["#5", 2], ["엔진", 1]]);
  expect(lanes[1].card).toBe(card);
});

test("칸의 시작은 정시와 자정으로 내린다", () => {
  const time: number = new Date(2026, 11, 18, 9, 45).getTime();
  expect(columnStart(time, TimeUnit.HOUR)).toBe(new Date(2026, 11, 18, 9).getTime());
  expect(columnStart(time, TimeUnit.DAY)).toBe(new Date(2026, 11, 18).getTime());
});

test("기록이 이틀 안이면 시간 단위, 넘으면 일 단위로 연다", () => {
  const now: number = new Date(2026, 11, 18).getTime();
  expect(defaultUnit(now - 3600000, now)).toBe(TimeUnit.HOUR);
  expect(defaultUnit(now - 3 * 24 * 3600000, now)).toBe(TimeUnit.DAY);
});
