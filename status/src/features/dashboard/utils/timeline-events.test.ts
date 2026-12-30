import { expect, test } from "vitest";

import { makeIssueTimelineEvents, makeRepositoryTimelineEvents } from "./timeline-events";
import type { TimelineEvent } from "@/features/dashboard/types";
import type { WorkflowRun } from "@/types/github";
import type { IssueDetail, TimelineSource } from "@/types/shared";

function createRun(file: string, title: string, conclusion: string): WorkflowRun {
  return {
    id: 1,
    name: "",
    path: `.github/workflows/${file}`,
    display_title: title,
    status: "completed",
    conclusion,
    run_started_at: "2026-12-18T00:00:00Z",
    updated_at: "2026-12-18T00:05:00Z",
    html_url: `https://example.invalid/${title}`,
  };
}

function createSource(runs: WorkflowRun[]): TimelineSource {
  return {
    board: { issues: [], pullRequests: [], runs, repliedIssueNumbers: [] },
    labelEvents: [],
    comments: [],
    branchCommits: [],
  };
}

function createDetail(issueNumber: number, runs: WorkflowRun[]): IssueDetail {
  return {
    issue: {
      number: issueNumber,
      title: "",
      state: "open",
      created_at: "",
      updated_at: "",
      html_url: "",
      body: "",
      labels: [],
    },
    comments: [],
    issueEvents: [],
    pullRequest: null,
    pullRequestComments: [],
    pullRequestEvents: [],
    commits: [],
    runs,
  };
}

function summary(events: TimelineEvent[]): string[] {
  return events.map((event) => `${event.numberText} ${event.text}`);
}

test("실패한 실행은 그 이슈나 PR 의 번호와 역할 이름으로 적고, PR 은 글에도 남긴다", () => {
  const source = createSource([
    createRun("claude-work.yml", "claude-work code issue #5", "failure"),
    createRun("claude-test.yml", "claude-test PR #10", "failure"),
    createRun("claude-review.yml", "claude-review PR #10", "success"),
  ]);

  const events = makeRepositoryTimelineEvents(source);
  expect(summary(events)).toEqual(["#5 실행 실패: 일꾼", "#10 실행 실패: 테스터 (PR #10)"]);
  // 타임라인의 줄 이름은 글이 아니라 이 표시로 PR 인지 안다
  expect(events.map((event) => event.isPullRequest)).toEqual([false, true]);
});

test("어느 이슈의 실행인지 모르면 번호 없이 실행 이름을 그대로 적는다", () => {
  const source = createSource([createRun("claude-dispatch.yml", "claude-dispatch", "failure")]);

  expect(summary(makeRepositoryTimelineEvents(source))).toEqual([" 실행 실패: claude-dispatch"]);
});

test("이슈 하나의 타임라인에는 그 이슈에서 실패한 실행만 넣는다", () => {
  const detail = createDetail(5, [
    createRun("claude-work.yml", "claude-work code issue #5", "failure"),
    createRun("claude-work.yml", "claude-work code issue #6", "failure"),
    createRun("claude-work.yml", "claude-work code issue #5", "success"),
  ]);

  expect(summary(makeIssueTimelineEvents(detail))).toEqual(["#5 실행 실패: 일꾼"]);
});
