import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineLane } from "@/features/dashboard/types/timeline-lane";
import { TimeUnit } from "@/features/dashboard/types/time-unit";
import { Actor } from "@/features/dashboard/types/actor";
import { clockText } from "@/utils/time";

const HOUR_MS: number = 3600000;
const DAY_MS: number = 24 * HOUR_MS;
const HOUR_UNIT_MAX_SPAN_MS: number = 2 * DAY_MS;

export function unitLength(unit: TimeUnit): number {
  if (unit === TimeUnit.DAY) {
    return DAY_MS;
  }
  return HOUR_MS;
}

/**
 * 처음 보여 줄 단위를 고릅니다.
 *
 * @param first - 가장 오래된 기록의 시각(ms).
 * @param now - 지금 시각(ms).
 * @returns 기록이 이틀 안이면 시간, 아니면 일.
 */
export function defaultUnit(first: number, now: number): TimeUnit {
  if (now - first <= HOUR_UNIT_MAX_SPAN_MS) {
    return TimeUnit.HOUR;
  }
  return TimeUnit.DAY;
}

/**
 * 시각이 든 칸의 시작 시각을 돌려줍니다. 일 단위는 이 브라우저 시간대의 자정입니다.
 *
 * @param time - 시각(ms).
 * @param unit - 칸 하나의 길이.
 * @returns 칸의 시작 시각(ms).
 */
export function columnStart(time: number, unit: TimeUnit): number {
  const date: Date = new Date(time);
  if (unit === TimeUnit.DAY) {
    date.setHours(0, 0, 0, 0);
  } else {
    date.setMinutes(0, 0, 0);
  }
  return date.getTime();
}

/**
 * 칸 머리에 적을 글을 돌려줍니다.
 *
 * @param time - 칸의 시작 시각(ms).
 * @param unit - 칸 하나의 길이.
 * @returns 일 단위와 자정은 "12/18", 그 밖의 시간 단위는 "09:00".
 */
export function columnText(time: number, unit: TimeUnit): string {
  const date: Date = new Date(time);
  if (unit === TimeUnit.DAY || date.getHours() === 0) {
    return `${date.getMonth() + 1}/${date.getDate()}`;
  }
  return clockText(date.toISOString());
}

function cardOfNumber(cards: readonly IssueCard[], numberText: string): IssueCard | null {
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

/**
 * 기록을 이슈마다 한 줄로 모읍니다. PR 의 기록은 그 이슈의 줄에 들어갑니다.
 *
 * @param events - 기록.
 * @param cards - 이슈와 그 PR, 단계.
 * @returns 먼저 시작한 줄부터. 카드가 없는 번호는 번호로, 번호 없는 기록은 "엔진" 으로 줄을 만듭니다.
 */
export function timelineLanes(events: readonly TimelineEvent[], cards: readonly IssueCard[]): TimelineLane[] {
  const oldestFirst: TimelineEvent[] = events.toSorted((left: TimelineEvent, right: TimelineEvent): number =>
    left.at.localeCompare(right.at));
  const lanes: Map<string, TimelineLane> = new Map();
  for (const event of oldestFirst) {
    const numberText: string = event.numberText === "" ? Actor.ENGINE : event.numberText;
    const card: IssueCard | null = cardOfNumber(cards, numberText);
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

// PR 의 코멘트·리뷰 주소. 이슈와 PR 은 번호를 함께 쓰므로 주소로 가린다
const PULL_URL: RegExp = /\/pull\/\d+/;

/**
 * 줄 머리에 적을 이름을 돌려줍니다. 카드가 없는 번호의 기록이 PR 주소를 가리키면 "PR #N" 으로 적어요.
 *
 * @param lane - 타임라인의 줄.
 * @returns "#N", "PR #N", 또는 "엔진".
 */
export function laneKeyText(lane: TimelineLane): string {
  if (lane.card !== null || !lane.key.startsWith("#")) {
    return lane.key;
  }
  const isPullRequest: boolean = lane.events.some((event: TimelineEvent): boolean => PULL_URL.test(event.url));
  return isPullRequest ? `PR ${lane.key}` : lane.key;
}

/**
 * 시각이 가까워 화면에서 겹칠 기록을 한 묶음으로 모읍니다. 묶음은 점 하나로 그립니다.
 *
 * @param events - 한 줄의 기록. 오래된 것부터.
 * @param gap - 점 하나가 차지하는 시간(ms). 묶음의 첫 기록에서 이 시간 안에 있는 기록이 한 묶음입니다.
 * @returns 오래된 묶음부터. 묶음마다 기록이 하나 이상 있습니다.
 */
export function markerGroups(events: readonly TimelineEvent[], gap: number): TimelineEvent[][] {
  const groups: TimelineEvent[][] = [];
  let groupStart: number = Number.NEGATIVE_INFINITY;
  for (const event of events) {
    const time: number = new Date(event.at).getTime();
    if (time - groupStart < gap) {
      groups[groups.length - 1].push(event);
    } else {
      groups.push([event]);
      groupStart = time;
    }
  }
  return groups;
}
