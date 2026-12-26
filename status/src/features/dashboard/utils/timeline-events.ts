import { REPOSITORY } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineDay } from "@/features/dashboard/types/timeline-day";
import { Actor } from "@/features/dashboard/types/actor";
import { pullRequestNumbers, testRunsOfIssue } from "@/features/dashboard/utils/stage";
import { isTesterCommit } from "@/features/dashboard/utils/work-rounds";
import { TEST_START } from "@/utils/comment-kind";
import type { IssueDetail } from "@/types/issue-detail";
import type { TimelineSource } from "@/types/timeline-source";
import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { IssueEvent } from "@/types/github/issue-event";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { dayText } from "@/utils/time";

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

const ACTOR_BY_COMMENT_START: readonly (readonly [string, Actor])[] = [
  ["📝", Actor.WORKER],
  ["📋", Actor.WORKER],
  ["🧭", Actor.WORKER],
  ["📡", Actor.WORKER],
  ["🤖 착수", Actor.DISPATCH],
  ["❓", Actor.DISPATCH],
  ["🤖", Actor.WORKER],
  [TEST_START, Actor.TESTER],
  // Eval 보고
  ["## 🧪", Actor.ENGINE],
  ["## 🔍", Actor.REVIEWER],
  ["⚠️", Actor.ENGINE],
  ["⏸", Actor.ENGINE],
  ["▶️", Actor.ENGINE],
  ["## 🛠", Actor.ENGINE],
  ["## 🚦", Actor.ENGINE],
];

function firstLine(text: string): string {
  return text.split("\n")[0];
}

function labelEvents(records: readonly IssueEvent[], number: number): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  for (const record of records) {
    if (record.event !== "labeled" || !("label" in record) || !(record.label.name in MEANING_BY_LABEL)) {
      continue;
    }
    const meaning: LabelMeaning = MEANING_BY_LABEL[record.label.name];
    events.push({
      at: record.created_at,
      numberText: `#${number}`,
      actor: meaning.actor,
      text: meaning.text,
      url: `https://github.com/${REPOSITORY}/issues/${number}`,
    });
  }
  return events;
}

function actorOfComment(body: string): Actor {
  for (const [start, actor] of ACTOR_BY_COMMENT_START) {
    if (body.startsWith(start)) {
      return actor;
    }
  }
  return Actor.PERSON;
}

function commentEvent(comment: Comment): TimelineEvent {
  const number: string = comment.issue_url.slice(comment.issue_url.lastIndexOf("/") + 1);
  return {
    at: comment.created_at,
    numberText: `#${number}`,
    actor: actorOfComment(comment.body),
    text: firstLine(comment.body).replace(/^#+\s*/, "").slice(0, 80),
    url: comment.html_url,
  };
}

function commitEvent(commit: Commit, issueNumber: number, testRuns: readonly WorkflowRun[]): TimelineEvent {
  let actor: Actor = Actor.WORKER;
  if (isTesterCommit(commit, testRuns)) {
    actor = Actor.TESTER;
  }
  return {
    at: commit.commit.committer.date,
    numberText: `#${issueNumber}`,
    actor: actor,
    text: `커밋: ${firstLine(commit.commit.message)}`,
    url: commit.html_url,
  };
}

/**
 * 이슈 하나와 그 PR 의 라벨, 코멘트, 커밋을 타임라인 줄로 만듭니다.
 *
 * @param detail - 이슈 화면이 읽은 것.
 * @returns 타임라인 줄. 순서는 정하지 않습니다.
 */
export function issueTimelineEvents(detail: IssueDetail): TimelineEvent[] {
  const issueNumber: number = detail.issue.number;
  const prNumbers: number[] = pullRequestNumbers(detail.pullRequest);
  const testRuns: WorkflowRun[] = testRunsOfIssue(detail.runs, issueNumber, prNumbers);
  const events: TimelineEvent[] = labelEvents(detail.issueEvents, issueNumber);
  for (const prNumber of prNumbers) {
    events.push(...labelEvents(detail.pullRequestEvents, prNumber));
  }
  for (const comment of [...detail.comments, ...detail.pullRequestComments]) {
    events.push(commentEvent(comment));
  }
  for (const commit of detail.commits) {
    events.push(commitEvent(commit, issueNumber, testRuns));
  }
  return events;
}

/**
 * 저장소 전체의 라벨, 코멘트, 실패한 실행, 작업 중인 브랜치의 커밋을 타임라인 줄로 만듭니다.
 *
 * @param source - 타임라인 화면이 읽은 것.
 * @returns 타임라인 줄. 순서는 정하지 않습니다.
 */
export function repositoryTimelineEvents(source: TimelineSource): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  for (const record of source.labelEvents) {
    events.push(...labelEvents([record], record.issue.number));
  }
  for (const comment of source.comments) {
    events.push(commentEvent(comment));
  }
  for (const run of source.board.runs) {
    if (run.conclusion === "failure") {
      events.push({
        at: run.updated_at,
        numberText: "",
        actor: Actor.ENGINE,
        text: `실행 실패: ${run.display_title}`,
        url: run.html_url,
      });
    }
  }
  for (const branch of source.branchCommits) {
    const prNumbers: number[] = [];
    for (const pullRequest of source.board.pullRequests) {
      prNumbers.push(pullRequest.number);
    }
    const testRuns: WorkflowRun[] = testRunsOfIssue(source.board.runs, branch.issueNumber, prNumbers);
    for (const commit of branch.commits) {
      events.push(commitEvent(commit, branch.issueNumber, testRuns));
    }
  }
  return events;
}

/**
 * 타임라인 줄을 최신순으로 늘어놓고 날짜별로 묶습니다.
 *
 * @param events - 타임라인 줄.
 * @returns 최신 날짜가 앞에 오는 묶음.
 */
export function timelineDays(events: readonly TimelineEvent[]): TimelineDay[] {
  const newestFirst: TimelineEvent[] = events.toSorted((left: TimelineEvent, right: TimelineEvent): number =>
    right.at.localeCompare(left.at));
  const eventsByDay: Map<string, TimelineEvent[]> = Map.groupBy(newestFirst, (event: TimelineEvent): string => dayText(event.at));
  const days: TimelineDay[] = [];
  for (const [day, dayEvents] of eventsByDay) {
    days.push({ day: day, events: dayEvents });
  }
  return days;
}
