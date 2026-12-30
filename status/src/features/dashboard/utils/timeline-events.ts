// 「타임라인」 화면의 사건을 만든다. 라벨, 코멘트, 커밋, 실패한 실행이 저마다 사건 하나가 된다.
// 읽는 차례: 이슈 하나의 사건 → 저장소 전체의 사건 → 날짜로 묶기 → 사건의 key → 라벨, 코멘트, 커밋을 사건으로 바꾸기
import { REPOSITORY } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import { Actor, type TimelineDay, type TimelineEvent } from "@/features/dashboard/types";
import {
  findRunRole,
  findRunTarget,
  getIssueTestRuns,
  getPullRequestNumbers,
  isRunOfIssue,
  MODULE_TEXT,
} from "@/features/dashboard/utils/stage";
import { isTesterCommit } from "@/features/dashboard/utils/work-rounds";
import type { Comment, Commit, IssueEvent, WorkflowRun } from "@/types/github";
import type { IssueDetail, TimelineSource } from "@/types/shared";
import { CommentStart } from "@/utils/comment-kind";
import { getDayText } from "@/utils/time";

export function makeIssueTimelineEvents(detail: IssueDetail): TimelineEvent[] {
  const issueNumber = detail.issue.number;
  const prNumbers = getPullRequestNumbers(detail.pullRequest);
  const testRuns = getIssueTestRuns(detail.runs, issueNumber, prNumbers);

  const events = makeLabelEvents(detail.issueEvents, issueNumber, false);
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
  const { board } = source;
  const prNumbers = board.pullRequests.map((pullRequest) => pullRequest.number);

  const events: TimelineEvent[] = [];
  for (const record of source.labelEvents) {
    // GitHub 은 PR 인 이슈에만 pull_request 를 싣는다
    const isPullRequest = "pull_request" in record.issue;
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
    const testRuns = getIssueTestRuns(board.runs, issueNumber, prNumbers);
    for (const commit of commits) {
      events.push(makeCommitEvent(commit, issueNumber, testRuns));
    }
  }
  return events;
}

// 최근 날짜부터, 하루 안에서도 최근 사건부터 놓는다.
export function groupEventsByDay(events: TimelineEvent[]): TimelineDay[] {
  const newestFirst = events.toSorted((left, right) => right.time.localeCompare(left.time));
  const eventsByDay = Map.groupBy(newestFirst, (event) => getDayText(event.time));
  return [...eventsByDay].map(([day, dayEvents]) => ({ day, events: dayEvents }));
}

// 목록에서 사건마다 다른 key 로 쓴다
export function getEventKey(event: TimelineEvent): string {
  return `${event.time} ${event.url} ${event.text}`;
}

// ── 라벨 ────────────────────────────────────────────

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

// 라벨을 붙인 기록만 사건으로 바꾼다. 위의 표에 없는 라벨은 뺀다.
function makeLabelEvents(
  records: IssueEvent[],
  number: number,
  isPullRequest: boolean,
): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  for (const record of records) {
    if (record.event !== "labeled" || !("label" in record)) {
      continue;
    }
    const meaning = MEANING_BY_LABEL[record.label.name];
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

// ── 코멘트 ──────────────────────────────────────────

const COMMENT_TEXT_MAX_LENGTH = 80;

// 코멘트의 첫머리로 누가 썼는지 안다. 위에서부터 보고 처음 맞는 줄을 쓴다.
const ACTOR_BY_COMMENT_START: [string, Actor][] = [
  ["📝", Actor.WORKER],
  ["📋", Actor.WORKER],
  ["🧭", Actor.WORKER],
  ["📡", Actor.WORKER],
  ["🤖 착수", Actor.DISPATCH],
  ["❓", Actor.DISPATCH],
  ["🤖", Actor.WORKER],
  [CommentStart.TEST, Actor.TESTER],
  ["## 🧪", Actor.ENGINE],
  ["## 🔍", Actor.REVIEWER],
  ["⚠️", Actor.ENGINE],
  ["⏸", Actor.ENGINE],
  ["▶️", Actor.ENGINE],
  ["## 🛠", Actor.ENGINE],
  ["## 🚦", Actor.ENGINE],
];

// PR 에 달린 코멘트의 주소. 맞는 예: https://github.com/o/r/pull/7#issuecomment-1
const PULL_URL = /\/pull\/\d+/;

function makeCommentEvent(comment: Comment): TimelineEvent {
  // 예: 「https://api.github.com/repos/…/issues/31」 → 「31」
  const number = comment.issue_url.slice(comment.issue_url.lastIndexOf("/") + 1);
  const title = getFirstLine(comment.body).replace(/^#+\s*/, "");
  return {
    time: comment.created_at,
    numberText: `#${number}`,
    isPullRequest: PULL_URL.test(comment.html_url),
    actor: getCommentActor(comment.body),
    text: title.slice(0, COMMENT_TEXT_MAX_LENGTH),
    url: comment.html_url,
  };
}

function getCommentActor(body: string): Actor {
  for (const [start, actor] of ACTOR_BY_COMMENT_START) {
    if (body.startsWith(start)) {
      return actor;
    }
  }
  return Actor.PERSON;
}

// ── 커밋과 실패한 실행 ──────────────────────────────

function makeCommitEvent(
  commit: Commit,
  issueNumber: number,
  testRuns: WorkflowRun[],
): TimelineEvent {
  return {
    time: commit.commit.committer.date,
    numberText: `#${issueNumber}`,
    isPullRequest: false,
    actor: isTesterCommit(commit, testRuns) ? Actor.TESTER : Actor.WORKER,
    text: `커밋: ${getFirstLine(commit.commit.message)}`,
    url: commit.html_url,
  };
}

// 어느 역할이 어느 이슈나 PR 에서 돌았는지 알면 그 번호와 역할 이름으로 적는다.
// 모르면(착수처럼 이슈 하나를 두고 돌지 않는 실행) 번호 없이 실행 이름을 그대로 적는다
function makeFailedRunEvent(run: WorkflowRun): TimelineEvent {
  const role = findRunRole(run);
  // 예: 「이슈 #5」, 「PR #10」
  const target = findRunTarget(run);
  let numberText = "";
  let isPullRequest = false;
  let text = `실행 실패: ${run.display_title}`;
  if (role !== null && target !== null) {
    numberText = target.slice(target.indexOf("#"));
    isPullRequest = target.startsWith("PR");
    // PR 에서 돈 실행은 글에도 PR 을 남긴다. 이슈의 줄에 섞여 보일 때 이슈에서 돈 실행과 가려 읽는다
    const prText = isPullRequest ? ` (${target})` : "";
    text = `실행 실패: ${MODULE_TEXT[role]}${prText}`;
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

function getFirstLine(text: string): string {
  return text.split("\n")[0];
}
