import { REPOSITORY } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineDay } from "@/features/dashboard/types/timeline-day";
import { Actor } from "@/features/dashboard/types/actor";
import { getPullRequestNumbers, getIssueTestRuns } from "@/features/dashboard/utils/stage";
import { isTesterCommit } from "@/features/dashboard/utils/work-rounds";
import { TEST_COMMENT_START } from "@/utils/comment-kind";
import type { IssueDetail } from "@/types/issue-detail";
import type { TimelineSource } from "@/types/timeline-source";
import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { IssueEvent } from "@/types/github/issue-event";
import type { PullRequest } from "@/types/github/pull-request";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { getDayText } from "@/utils/time";

interface LabelMeaning {
  readonly actor: Actor;
  readonly text: string;
}

const MEANING_BY_LABEL: Record<string, LabelMeaning> = {
  [EngineLabel.CLAUDE]: { actor: Actor.PERSON, text: "이슈를 맡김" },
  [EngineLabel.WORKING]: { actor: Actor.DISPATCH, text: "착수" },
  [EngineLabel.TESTING]: { actor: Actor.TESTER, text: "테스트 시작" },
  [EngineLabel.REVIEWING]: { actor: Actor.REVIEWER, text: "리뷰 시작" },
  [EngineLabel.FIXING]: { actor: Actor.WORKER, text: "재작업 시작" },
  [EngineLabel.CI]: { actor: Actor.REVIEWER, text: "리뷰 통과 — CI 확인" },
  [EngineLabel.PASSED]: { actor: Actor.ENGINE, text: "통과" },
  [EngineLabel.LIMIT]: { actor: Actor.ENGINE, text: "사용량 한도로 쉼" },
  [EngineLabel.HALTED]: { actor: Actor.ENGINE, text: "멈춤" },
};

const HEADING_MARK: RegExp = /^#+\s*/;
const COMMENT_TEXT_MAX_LENGTH: number = 80;

const ACTOR_BY_COMMENT_START: readonly (readonly [string, Actor])[] = [
  ["📝", Actor.WORKER],
  ["📋", Actor.WORKER],
  ["🧭", Actor.WORKER],
  ["📡", Actor.WORKER],
  ["🤖 착수", Actor.DISPATCH],
  ["❓", Actor.DISPATCH],
  ["🤖", Actor.WORKER],
  [TEST_COMMENT_START, Actor.TESTER],
  ["## 🧪", Actor.ENGINE],
  ["## 🔍", Actor.REVIEWER],
  ["⚠️", Actor.ENGINE],
  ["⏸", Actor.ENGINE],
  ["▶️", Actor.ENGINE],
  ["## 🛠", Actor.ENGINE],
  ["## 🚦", Actor.ENGINE],
];

function getFirstLine(text: string): string {
  return text.split("\n")[0];
}

function makeLabelEvents(records: readonly IssueEvent[], number: number): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  for (const record of records) {
    if (record.event !== "labeled" || !("label" in record) || !(record.label.name in MEANING_BY_LABEL)) {
      continue;
    }
    const meaning: LabelMeaning = MEANING_BY_LABEL[record.label.name];
    events.push({
      time: record.created_at,
      numberText: `#${number}`,
      actor: meaning.actor,
      text: meaning.text,
      url: `https://github.com/${REPOSITORY}/issues/${number}`,
    });
  }
  return events;
}

function getCommentActor(body: string): Actor {
  for (const [start, actor] of ACTOR_BY_COMMENT_START) {
    if (body.startsWith(start)) {
      return actor;
    }
  }
  return Actor.PERSON;
}

function makeCommentEvent(comment: Comment): TimelineEvent {
  const number: string = comment.issue_url.slice(comment.issue_url.lastIndexOf("/") + 1);
  return {
    time: comment.created_at,
    numberText: `#${number}`,
    actor: getCommentActor(comment.body),
    text: getFirstLine(comment.body).replace(HEADING_MARK, "").slice(0, COMMENT_TEXT_MAX_LENGTH),
    url: comment.html_url,
  };
}

function makeCommitEvent(commit: Commit, issueNumber: number, testRuns: readonly WorkflowRun[]): TimelineEvent {
  return {
    time: commit.commit.committer.date,
    numberText: `#${issueNumber}`,
    actor: isTesterCommit(commit, testRuns) ? Actor.TESTER : Actor.WORKER,
    text: `커밋: ${getFirstLine(commit.commit.message)}`,
    url: commit.html_url,
  };
}

export function makeIssueTimelineEvents(detail: IssueDetail): TimelineEvent[] {
  const issueNumber: number = detail.issue.number;
  const prNumbers: number[] = getPullRequestNumbers(detail.pullRequest);
  const testRuns: WorkflowRun[] = getIssueTestRuns(detail.runs, issueNumber, prNumbers);
  const events: TimelineEvent[] = makeLabelEvents(detail.issueEvents, issueNumber);
  for (const prNumber of prNumbers) {
    events.push(...makeLabelEvents(detail.pullRequestEvents, prNumber));
  }
  for (const comment of [...detail.comments, ...detail.pullRequestComments]) {
    events.push(makeCommentEvent(comment));
  }
  for (const commit of detail.commits) {
    events.push(makeCommitEvent(commit, issueNumber, testRuns));
  }
  return events;
}

export function makeRepositoryTimelineEvents(source: TimelineSource): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  for (const record of source.labelEvents) {
    events.push(...makeLabelEvents([record], record.issue.number));
  }
  for (const comment of source.comments) {
    events.push(makeCommentEvent(comment));
  }
  for (const run of source.board.runs) {
    if (run.conclusion === "failure") {
      events.push({
        time: run.updated_at,
        numberText: "",
        actor: Actor.ENGINE,
        text: `실행 실패: ${run.display_title}`,
        url: run.html_url,
      });
    }
  }
  const prNumbers: number[] = source.board.pullRequests.map((pullRequest: PullRequest): number => pullRequest.number);
  for (const branch of source.branchCommits) {
    const testRuns: WorkflowRun[] = getIssueTestRuns(source.board.runs, branch.issueNumber, prNumbers);
    for (const commit of branch.commits) {
      events.push(makeCommitEvent(commit, branch.issueNumber, testRuns));
    }
  }
  return events;
}

export function groupEventsByDay(events: readonly TimelineEvent[]): TimelineDay[] {
  const newestFirst: TimelineEvent[] = events.toSorted((left: TimelineEvent, right: TimelineEvent): number =>
    right.time.localeCompare(left.time));
  const eventsByDay: Map<string, TimelineEvent[]> = Map.groupBy(newestFirst, (event: TimelineEvent): string => getDayText(event.time));
  const days: TimelineDay[] = [];
  for (const [day, dayEvents] of eventsByDay) {
    days.push({ day: day, events: dayEvents });
  }
  return days;
}
