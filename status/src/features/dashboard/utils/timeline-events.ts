import { REPOSITORY, getIssueBranch } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import { Actor } from "@/features/dashboard/types/actor";
import type { Stage } from "@/features/dashboard/types/stage";
import type { TimelineDay } from "@/features/dashboard/types/timeline-day";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import { getFirstLine } from "@/features/dashboard/utils/comment-title";
import { getCommitSubject } from "@/features/dashboard/utils/commits";
import { findRunRole, findRunTarget, getIssueTestRuns, getPullRequestNumbers, isRunOfIssue, type RunTarget } from "@/features/dashboard/utils/issue-runs";
import { ROLE_TEXT } from "@/features/dashboard/utils/stage";
import { isTesterCommit } from "@/features/dashboard/utils/work-rounds";
import { findPullRequest } from "@/lib/github/branch";
import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { IssueEvent } from "@/types/github/issue-event";
import type { PullRequest } from "@/types/github/pull-request";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { IssueDetail } from "@/types/issue-detail";
import type { TimelineSource } from "@/types/timeline-source";
import { CommentStart, isPersonComment } from "@/utils/comment-kind";
import { getDayText } from "@/utils/time";

export function makeIssueTimelineEvents(detail: IssueDetail): TimelineEvent[] {
  const issueNumber: number = detail.issue.number;
  const prNumbers: number[] = getPullRequestNumbers(detail.pullRequest);
  const testRuns: WorkflowRun[] = getIssueTestRuns(detail.runs, issueNumber, prNumbers);

  const events: TimelineEvent[] = makeLabelEvents(detail.issueEvents, issueNumber, false);
  for (const prNumber of prNumbers) {
    events.push(...makeLabelEvents(detail.pullRequestEvents, prNumber, true));
  }
  for (const comment of [...detail.comments, ...detail.pullRequestComments]) {
    events.push(makeCommentEvent(comment));
  }
  for (const commit of detail.commits) {
    events.push(makeCommitEvent(commit, issueNumber, testRuns));
  }
  for (const run of detail.runs) {
    if (run.conclusion === "failure" && isRunOfIssue(run, issueNumber, prNumbers)) {
      events.push(makeFailedRunEvent(run));
    }
  }
  return events;
}

export function makeRepositoryTimelineEvents(source: TimelineSource): TimelineEvent[] {
  const { board }: TimelineSource = source;

  const events: TimelineEvent[] = [];
  for (const record of source.labelEvents) {
    // GitHub 은 PR 인 이슈에만 pull_request 를 싣는다
    const isPullRequest: boolean = "pull_request" in record.issue;
    events.push(...makeLabelEvents([record], record.issue.number, isPullRequest));
  }
  for (const comment of source.comments) {
    events.push(makeCommentEvent(comment));
  }
  for (const run of board.runs) {
    if (run.conclusion === "failure") {
      events.push(makeFailedRunEvent(run));
    }
  }
  for (const { issueNumber, commits } of source.branchCommits) {
    const pullRequest: PullRequest | null = findPullRequest(board.pullRequests, getIssueBranch(issueNumber));
    const prNumbers: number[] = getPullRequestNumbers(pullRequest);
    const testRuns: WorkflowRun[] = getIssueTestRuns(board.runs, issueNumber, prNumbers);
    for (const commit of commits) {
      events.push(makeCommitEvent(commit, issueNumber, testRuns));
    }
  }
  return events;
}

export function groupEventsByDay(events: readonly TimelineEvent[]): TimelineDay[] {
  const newestFirst: TimelineEvent[] = events.toSorted((left: TimelineEvent, right: TimelineEvent): number => right.time.localeCompare(left.time));
  const eventsByDay: Map<string, TimelineEvent[]> = Map.groupBy(newestFirst, (event: TimelineEvent): string => getDayText(event.time));
  return [...eventsByDay].map(([day, dayEvents]: [string, TimelineEvent[]]) => ({ day, events: dayEvents }));
}

export function getEventKey(event: TimelineEvent): string {
  return `${event.time} ${event.url} ${event.text}`;
}

interface LabelMeaning {
  actor: Actor;
  text: string;
}

const MEANING_BY_LABEL: Record<string, LabelMeaning> = {
  [EngineLabel.CLAUDE]: { actor: Actor.PERSON, text: "이슈를 맡김" },
  [EngineLabel.WORKING]: { actor: Actor.DISPATCH, text: "착수" },
  [EngineLabel.TESTING]: { actor: Actor.TESTER, text: "테스트 시작" },
  [EngineLabel.REVIEWING]: { actor: Actor.REVIEWER, text: "리뷰 시작" },
  [EngineLabel.FIXING]: { actor: Actor.WORKER, text: "재작업 시작" },
  [EngineLabel.CI]: { actor: Actor.REVIEWER, text: "리뷰 통과 — 자동 검사" },
  [EngineLabel.PASSED]: { actor: Actor.ENGINE, text: "통과" },
  [EngineLabel.LIMIT]: { actor: Actor.ENGINE, text: "사용량 한도로 쉼" },
  [EngineLabel.HALTED]: { actor: Actor.ENGINE, text: "멈춤" },
};

function makeLabelEvents(records: readonly IssueEvent[], number: number, isPullRequest: boolean): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  for (const record of records) {
    if (record.event !== "labeled" || !("label" in record)) {
      continue;
    }
    const meaning: LabelMeaning = MEANING_BY_LABEL[record.label.name];
    if (meaning === undefined) {
      continue;
    }
    events.push({
      time: record.created_at,
      numberText: `#${number}`,
      isPullRequest,
      actor: meaning.actor,
      text: meaning.text,
      url: `https://github.com/${REPOSITORY}/issues/${number}`,
    });
  }
  return events;
}

const COMMENT_TEXT_MAX_LENGTH: number = 80;

// 위에서부터 처음 맞는 줄을 쓰므로 「🤖 착수」가 「🤖」보다 앞에 있어야 한다
const ACTOR_BY_COMMENT_START: [string, Actor][] = [
  ["📝", Actor.WORKER],
  ["📋", Actor.WORKER],
  ["🧭", Actor.WORKER],
  ["📡", Actor.WORKER],
  ["🤖 착수", Actor.DISPATCH],
  ["❓", Actor.DISPATCH],
  ["🤖", Actor.WORKER],
  [CommentStart.TEST, Actor.TESTER],
  ["## 🔍", Actor.REVIEWER],
];

// 맞는 예: https://github.com/o/r/pull/7#issuecomment-1
const PULL_URL: RegExp = /\/pull\/\d+/;
const LEADING_HASHES: RegExp = /^#+\s*/;

function makeCommentEvent(comment: Comment): TimelineEvent {
  const number: string = comment.issue_url.slice(comment.issue_url.lastIndexOf("/") + 1);
  const title: string = getFirstLine(comment.body).replace(LEADING_HASHES, "");
  return {
    time: comment.created_at,
    numberText: `#${number}`,
    isPullRequest: PULL_URL.test(comment.html_url),
    actor: getCommentActor(comment),
    text: title.slice(0, COMMENT_TEXT_MAX_LENGTH),
    url: comment.html_url,
  };
}

function getCommentActor(comment: Comment): Actor {
  for (const [start, actor] of ACTOR_BY_COMMENT_START) {
    if (comment.body.startsWith(start)) {
      return actor;
    }
  }
  return isPersonComment(comment) ? Actor.PERSON : Actor.ENGINE;
}

function makeCommitEvent(commit: Commit, issueNumber: number, testRuns: readonly WorkflowRun[]): TimelineEvent {
  return {
    time: commit.commit.committer.date,
    numberText: `#${issueNumber}`,
    isPullRequest: false,
    actor: isTesterCommit(commit, testRuns) ? Actor.TESTER : Actor.WORKER,
    text: `커밋: ${getCommitSubject(commit)}`,
    url: commit.html_url,
  };
}

function makeFailedRunEvent(run: WorkflowRun): TimelineEvent {
  const role: Stage | null = findRunRole(run);
  const target: RunTarget | null = findRunTarget(run);
  let numberText: string = "";
  let isPullRequest: boolean = false;
  let text: string = `실행 실패: ${run.display_title}`;
  if (role !== null && target !== null) {
    numberText = `#${target.number}`;
    isPullRequest = target.isPullRequest;
    const prText: string = isPullRequest ? ` (PR ${numberText})` : "";
    text = `실행 실패: ${ROLE_TEXT[role]}${prText}`;
  }
  return {
    time: run.updated_at,
    numberText,
    isPullRequest,
    actor: Actor.ENGINE,
    text,
    url: run.html_url,
  };
}
