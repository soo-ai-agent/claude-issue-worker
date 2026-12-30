import { getClockText } from "@/utils/time";
import {
  type IssueCard,
  type TimelineEvent,
  type TimelineLane,
  TimeUnit,
  Actor,
} from "@/features/dashboard/types";

const HOUR_MS = 3600000;
const DAY_MS = 24 * HOUR_MS;
const HOUR_UNIT_MAX_SPAN_MS = 2 * DAY_MS;

// 표의 가로축. startTime 이 왼쪽 끝이고, 칸 하나가 unitLength 만큼의 시간이다
export interface TimeAxis {
  startTime: number;
  unitLength: number;
  columnCount: number;
}

export function makeTimeAxis(firstTime: number, now: number, unit: TimeUnit): TimeAxis {
  const startTime = getColumnStart(firstTime, unit);
  const unitLength = unit === TimeUnit.DAY ? DAY_MS : HOUR_MS;
  // TODO: 칸 수에 상한이 없다. 기록이 길어 표가 너무 넓어지면 읽는 기간을 자른다
  const columnCount = Math.floor((now - startTime) / unitLength) + 1;
  return { startTime, unitLength, columnCount };
}

// 시각이 가로축의 어디쯤인가. 왼쪽 끝이 0, 오른쪽 끝이 1 이다
export function getAxisRatio(axis: TimeAxis, time: number): number {
  return (time - axis.startTime) / (axis.columnCount * axis.unitLength);
}

export function getAxisPercent(axis: TimeAxis, time: number): string {
  return `${getAxisRatio(axis, time) * 100}%`;
}

export function getDefaultUnit(oldestTime: number, now: number): TimeUnit {
  if (now - oldestTime <= HOUR_UNIT_MAX_SPAN_MS) {
    return TimeUnit.HOUR;
  }
  return TimeUnit.DAY;
}

export function getColumnStart(time: number, unit: TimeUnit): number {
  const date = new Date(time);
  if (unit === TimeUnit.DAY) {
    date.setHours(0, 0, 0, 0);
  } else {
    date.setMinutes(0, 0, 0);
  }
  return date.getTime();
}

export function makeColumnText(time: number, unit: TimeUnit): string {
  const date = new Date(time);
  if (unit === TimeUnit.DAY || date.getHours() === 0) {
    return `${date.getMonth() + 1}/${date.getDate()}`;
  }
  return getClockText(date.toISOString());
}

// 기록에 적힌 "#5" 가 이슈 번호일 수도, 그 이슈의 PR 번호일 수도 있다
function findCardByNumber(cards: IssueCard[], numberText: string): IssueCard | null {
  for (const card of cards) {
    const isIssue = `#${card.issue.number}` === numberText;
    const isPullRequest = card.pullRequest !== null && `#${card.pullRequest.number}` === numberText;
    if (isIssue || isPullRequest) {
      return card;
    }
  }
  return null;
}

// 기록을 이슈마다 한 줄로 모은다. 번호가 없는 기록은 「엔진」 줄에 모은다
export function makeTimelineLanes(events: TimelineEvent[], cards: IssueCard[]): TimelineLane[] {
  const oldestFirst = events.toSorted((left, right) => left.time.localeCompare(right.time));
  const lanes = new Map<string, TimelineLane>();
  for (const event of oldestFirst) {
    const numberText = event.numberText === "" ? Actor.ENGINE : event.numberText;
    const card = findCardByNumber(cards, numberText);
    const key = card === null ? numberText : `#${card.issue.number}`;
    const lane = lanes.get(key);
    if (lane === undefined) {
      lanes.set(key, { key, card, events: [event] });
    } else {
      lane.events.push(event);
    }
  }
  return [...lanes.values()];
}

// 맞는 예: https://github.com/o/r/pull/7#issuecomment-1
const PULL_URL = /\/pull\/\d+/;

// 이슈와 PR 은 번호를 함께 써서, 그 번호의 기록이 PR 의 것인지로 가린다.
// PR 의 코멘트는 주소가 PR 을 가리킨다. PR 에서 실패한 실행은 주소가 실행이라,
// timeline-events.ts 가 글 끝에 적어 둔 「(PR #10)」으로 안다
function isPullRequestEvent(event: TimelineEvent, numberText: string): boolean {
  return PULL_URL.test(event.url) || event.text.endsWith(`(PR ${numberText})`);
}

export function getLaneName(lane: TimelineLane): string {
  if (lane.card !== null || !lane.key.startsWith("#")) {
    return lane.key;
  }
  const isPullRequest = lane.events.some((event) => isPullRequestEvent(event, lane.key));
  return isPullRequest ? `PR ${lane.key}` : lane.key;
}

// 점이 겹치지 않게, 묶음의 첫 기록에서 minGapMs 안에 있는 기록을 한 묶음으로 만든다
export function groupNearEvents(events: TimelineEvent[], minGapMs: number): TimelineEvent[][] {
  const groups: TimelineEvent[][] = [];
  let groupStart = Number.NEGATIVE_INFINITY;
  for (const event of events) {
    const time = new Date(event.time).getTime();
    if (time - groupStart < minGapMs) {
      groups[groups.length - 1].push(event);
    } else {
      groups.push([event]);
      groupStart = time;
    }
  }
  return groups;
}
