import type { JSX } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { type IssueCard, Progress } from "@/features/dashboard/types/stage";
import { Actor, type TimelineDay, type TimelineEvent } from "@/features/dashboard/types/timeline-event";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import { toneOfStage } from "@/features/dashboard/utils/status-tone";
import { clockText } from "@/utils/time";
import styles from "@styles/features/dashboard/components/timeline-list.module.css";

// 눈금 5개 = 25% 간격. CSS 의 세로 눈금선도 25% 간격이다
const TICK_COUNT: number = 5;

interface TimelineLane {
  readonly key: string;
  readonly card: IssueCard | null;
  readonly events: TimelineEvent[];
}

function timeOf(event: TimelineEvent): number {
  return new Date(event.at).getTime();
}

function tickText(time: number, crossesDays: boolean): string {
  const date: Date = new Date(time);
  const clock: string = clockText(date.toISOString());
  if (!crossesDays) {
    return clock;
  }
  return `${date.getMonth() + 1}/${date.getDate()} ${clock}`;
}

/**
 * 이슈마다 한 줄을 만듭니다. PR 의 기록은 그 이슈의 줄에 들어갑니다.
 * 카드가 없는 번호(오래전에 닫힌 이슈)와 번호 없는 기록(실패한 실행)은 번호나 "엔진" 으로 따로 줄을 만듭니다.
 */
function lanesOf(events: readonly TimelineEvent[], cards: readonly IssueCard[]): TimelineLane[] {
  const laneByNumber: Map<string, TimelineLane> = new Map();
  const lanes: TimelineLane[] = [];
  const oldestFirst: TimelineEvent[] = events.toSorted((left: TimelineEvent, right: TimelineEvent) =>
    left.at.localeCompare(right.at));
  for (const event of oldestFirst) {
    const numberText: string = event.numberText === "" ? Actor.Engine : event.numberText;
    let lane: TimelineLane | undefined = laneByNumber.get(numberText);
    if (lane === undefined) {
      const card: IssueCard | null = cards.find((candidate: IssueCard) =>
        `#${candidate.issue.number}` === numberText || `#${candidate.pullRequest?.number}` === numberText) ?? null;
      const key: string = card === null ? numberText : `#${card.issue.number}`;
      lane = lanes.find((existing: TimelineLane) => existing.key === key);
      if (lane === undefined) {
        lane = { key: key, card: card, events: [] };
        lanes.push(lane);
      }
      laneByNumber.set(numberText, lane);
    }
    lane.events.push(event);
  }
  return lanes;
}

function LaneLabel({ lane }: { lane: TimelineLane }): JSX.Element {
  if (lane.card === null) {
    return <span className={styles.label}><span className={styles.key}>{lane.key}</span></span>;
  }
  return (
    <span className={styles.label}>
      <span className={styles.key}>{lane.key}</span>
      <span className={styles.title}>{lane.card.issue.title}</span>
      <StatusBadge tone={toneOfStage(lane.card.state)} label={STAGE_TEXT[lane.card.state.stage]} />
    </span>
  );
}

/** Jira 타임라인처럼 왼쪽에 이슈, 오른쪽에 시간 축과 이슈마다 막대 하나를 그린다 */
export function TimelineList(
  { days, cards }: { days: readonly TimelineDay[]; cards: readonly IssueCard[] },
): JSX.Element {
  const events: TimelineEvent[] = days.flatMap((day: TimelineDay) => day.events);
  if (events.length === 0) {
    return <p>아직 기록이 없어요.</p>;
  }
  const now: number = Date.now();
  const times: number[] = events.map(timeOf);
  const start: number = Math.min(...times);
  // 오른쪽 끝은 "지금" 이다. 기록이 하나뿐이어도 0 으로 나누지 않도록 1분은 잡는다
  const span: number = Math.max(Math.max(now, ...times) - start, 60000);
  const percent = (time: number): number => ((time - start) / span) * 100;
  const crossesDays: boolean = new Date(start).toDateString() !== new Date(now).toDateString();
  const ticks: number[] = Array.from({ length: TICK_COUNT }, (_: unknown, index: number) =>
    start + (span * index) / (TICK_COUNT - 1));

  return (
    <div className={styles.chart}>
      <div className={styles.scroll}>
        <div className={styles.grid}>
          <div className={styles.header}>
            <span className={styles.headerLabel}>이슈</span>
            <div className={styles.axis}>
              {ticks.map((tick: number) => (
                <span key={tick} className={styles.tick} style={{ left: `${percent(tick)}%` }}>
                  {tickText(tick, crossesDays)}
                </span>
              ))}
            </div>
          </div>
          {lanesOf(events, cards).map((lane: TimelineLane) => {
            const first: number = timeOf(lane.events[0]);
            // 도는 중인 이슈는 막대가 지금까지 이어진다
            const last: number = lane.card?.state.progress === Progress.Running
              ? now
              : timeOf(lane.events[lane.events.length - 1]);
            return (
              <div key={lane.key} className={styles.lane}>
                <LaneLabel lane={lane} />
                <div className={styles.track}>
                  <span className={styles.now} style={{ left: `${percent(now)}%` }} aria-hidden="true" />
                  <span
                    className={styles.bar}
                    data-tone={lane.card === null ? null : toneOfStage(lane.card.state)}
                    style={{ left: `${percent(first)}%`, width: `${percent(last) - percent(first)}%` }}
                  >
                    <span className={styles.barText}>{lane.card?.issue.title ?? lane.key}</span>
                  </span>
                  {lane.events.map((event: TimelineEvent) => {
                    const description: string = `${clockText(event.at)} ${event.actor} - ${event.text}`;
                    return (
                      <a
                        key={`${event.at} ${event.url} ${event.text}`}
                        className={styles.marker}
                        data-actor={event.actor}
                        href={event.url}
                        style={{ left: `${percent(timeOf(event))}%` }}
                        title={description}
                        aria-label={description}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
