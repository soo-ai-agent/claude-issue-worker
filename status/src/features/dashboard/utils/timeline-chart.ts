import { getClockText } from "@/utils/time";
import { TimeUnit, Actor } from "@/features/dashboard/types";
import type { IssueCard, TimelineEvent, TimelineLane } from "@/features/dashboard/types";

const HOUR_MS = 3600000;
const DAY_MS = 24 * HOUR_MS;
const HOUR_UNIT_MAX_SPAN_MS = 2 * DAY_MS;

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

// 카드가 없는 번호는 병합됐거나 닫힌 PR 일 수 있다
export function getLaneName(lane: TimelineLane): string {
  const isPullRequest = lane.card === null && lane.events.some((event) => event.isPullRequest);
  return isPullRequest ? `PR ${lane.key}` : lane.key;
}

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
