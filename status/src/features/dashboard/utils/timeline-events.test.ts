import { expect, test } from "vitest";

import { makeIssueTimelineEvents, makeRepositoryTimelineEvents } from "./timeline-events";
import { Actor } from "@/features/dashboard/types/actor";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { Comment } from "@/types/github/comment";
import type { PullRequest } from "@/types/github/pull-request";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { IssueDetail } from "@/types/issue-detail";
import type { TimelineSource } from "@/types/timeline-source";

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

function summary(events: readonly TimelineEvent[]): string[] {
  return events.map((event: TimelineEvent): string => `${event.numberText} ${event.text}`);
}

test("실패한 실행은 그 이슈나 PR 의 번호와 역할 이름으로 적고, PR 은 글에도 남긴다", (): void => {
  const source: TimelineSource = createSource([
    createRun("claude-work.yml", "claude-work code issue #5", "failure"),
    createRun("claude-test.yml", "claude-test PR #10", "failure"),
    createRun("claude-review.yml", "claude-review PR #10", "success"),
  ]);

  const events: TimelineEvent[] = makeRepositoryTimelineEvents(source);
  expect(summary(events)).toEqual(["#5 실행 실패: 일꾼", "#10 실행 실패: 테스터 (PR #10)"]);
  expect(events.map((event: TimelineEvent): boolean => event.isPullRequest)).toEqual([false, true]);
});

test("어느 이슈의 실행인지 모르면 번호 없이 실행 이름을 그대로 적는다", (): void => {
  const source: TimelineSource = createSource([createRun("claude-dispatch.yml", "claude-dispatch", "failure")]);

  expect(summary(makeRepositoryTimelineEvents(source))).toEqual([" 실행 실패: claude-dispatch"]);
});

test("이슈 하나의 타임라인에는 그 이슈에서 실패한 실행만 넣는다", (): void => {
  const detail: IssueDetail = createDetail(5, [
    createRun("claude-work.yml", "claude-work code issue #5", "failure"),
    createRun("claude-work.yml", "claude-work code issue #6", "failure"),
    createRun("claude-work.yml", "claude-work code issue #5", "success"),
  ]);

  expect(summary(makeIssueTimelineEvents(detail))).toEqual(["#5 실행 실패: 일꾼"]);
});

test("다른 이슈의 PR 을 테스트하는 동안 올라온 커밋은 일꾼의 것이다", (): void => {
  const source: TimelineSource = createSource([createRun("claude-test.yml", "claude-test PR #10", "success")]);
  source.board.pullRequests = [{ number: 10, head: { ref: "claude/issue-5" } } as PullRequest];
  const commit = {
    sha: "a",
    html_url: "",
    commit: { message: "feat: 첫째", committer: { date: "2026-12-18T00:03:00Z" } },
  };
  source.branchCommits = [
    { issueNumber: 5, commits: [commit] },
    { issueNumber: 6, commits: [commit] },
  ];

  const actors: Actor[] = makeRepositoryTimelineEvents(source).map((event: TimelineEvent): Actor => event.actor);
  expect(actors).toEqual([Actor.TESTER, Actor.WORKER]);
});

test("엔진이 이슈나 PR 을 닫으며 남긴 코멘트는 엔진이 한 일이고, ✅ 로 시작하는 답은 사람의 것이다", (): void => {
  const bodies: string[] = [
    "✅ 연결된 PR 이 머지되어 있어 이슈를 닫아요.",
    "✅ PR #7 을 `develop` 브랜치에 병합해 이 이슈를 닫아요.",
    "🧹 연결된 이슈 #5 가 닫혀 있어 PR 도 닫아요.",
    "⚠️ 작업이 끝까지 가지 못했어요.",
    "✅ PR #7 확인했어요",
  ];
  const source: TimelineSource = createSource([]);
  source.comments = bodies.map((body: string): Comment => ({ body, created_at: "", html_url: "", issue_url: "" }) as Comment);

  const actors: Actor[] = makeRepositoryTimelineEvents(source).map((event: TimelineEvent): Actor => event.actor);
  expect(actors).toEqual([Actor.ENGINE, Actor.ENGINE, Actor.ENGINE, Actor.ENGINE, Actor.PERSON]);
});
