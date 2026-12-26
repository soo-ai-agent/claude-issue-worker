import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineLane } from "@/features/dashboard/types/timeline-lane";
import { TimeUnit } from "@/features/dashboard/types/time-unit";
import { Actor } from "@/features/dashboard/types/actor";
import { getClockText } from "@/utils/time";

const HOUR_MS: number = 3600000;
const DAY_MS: number = 24 * HOUR_MS;
const HOUR_UNIT_MAX_SPAN_MS: number = 2 * DAY_MS;

export function getUnitLength(unit: TimeUnit): number {
  if (unit === TimeUnit.DAY) {
    return DAY_MS;
  }
  return HOUR_MS;
}

export function getDefaultUnit(oldestTime: number, now: number): TimeUnit {
  if (now - oldestTime <= HOUR_UNIT_MAX_SPAN_MS) {
    return TimeUnit.HOUR;
  }
  return TimeUnit.DAY;
}

export function getColumnStart(time: number, unit: TimeUnit): number {
  const date: Date = new Date(time);
  if (unit === TimeUnit.DAY) {
    date.setHours(0, 0, 0, 0);
  } else {
    date.setMinutes(0, 0, 0);
  }
  return date.getTime();
}

export function makeColumnText(time: number, unit: TimeUnit): string {
  const date: Date = new Date(time);
  if (unit === TimeUnit.DAY || date.getHours() === 0) {
    return `${date.getMonth() + 1}/${date.getDate()}`;
  }
  return getClockText(date.toISOString());
}

function findCardByNumber(cards: readonly IssueCard[], numberText: string): IssueCard | null {
  for (const card of cards) {
    if (`#${card.issue.number}` === numberText) {
      return card;
    }
    if (card.pullRequest !== null && `#${card.pullRequest.number}` === numberText) {
      return card;
    }
  }
  return null;
}

export function makeTimelineLanes(events: readonly TimelineEvent[], cards: readonly IssueCard[]): TimelineLane[] {
  const oldestFirst: TimelineEvent[] = events.toSorted((left: TimelineEvent, right: TimelineEvent): number =>
    left.time.localeCompare(right.time));
  const lanes: Map<string, TimelineLane> = new Map();
  for (const event of oldestFirst) {
    const numberText: string = event.numberText === "" ? Actor.ENGINE : event.numberText;
    const card: IssueCard | null = findCardByNumber(cards, numberText);
    const key: string = card === null ? numberText : `#${card.issue.number}`;
    const lane: TimelineLane | undefined = lanes.get(key);
    if (lane === undefined) {
      lanes.set(key, { key: key, card: card, events: [event] });
    } else {
      lane.events.push(event);
    }
  }
  return [...lanes.values()];
}

const PULL_URL: RegExp = /\/pull\/\d+/;

export function getLaneName(lane: TimelineLane): string {
  if (lane.card !== null || !lane.key.startsWith("#")) {
    return lane.key;
  }
  const isPullRequest: boolean = lane.events.some((event: TimelineEvent): boolean => PULL_URL.test(event.url));
  return isPullRequest ? `PR ${lane.key}` : lane.key;
}

export function groupNearEvents(events: readonly TimelineEvent[], minGapMs: number): TimelineEvent[][] {
  const groups: TimelineEvent[][] = [];
  let groupStart: number = Number.NEGATIVE_INFINITY;
  for (const event of events) {
    const time: number = new Date(event.time).getTime();
    if (time - groupStart < minGapMs) {
      groups[groups.length - 1].push(event);
    } else {
      groups.push([event]);
      groupStart = time;
    }
  }
  return groups;
}
