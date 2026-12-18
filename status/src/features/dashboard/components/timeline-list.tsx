import type { CSSProperties, JSX } from "react";

import { Actor, type TimelineDay, type TimelineEvent } from "@/features/dashboard/types/timeline-event";
import { clockText } from "@/utils/time";
import styles from "@styles/features/dashboard/components/timeline-list.module.css";

const TICK_COUNT: number = 5;

interface TimelineLane {
  readonly label: string;
  readonly events: readonly TimelineEvent[];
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

/** 이슈마다 한 줄. 일찍 시작한 이슈가 위로 온다. 번호 없는 기록(실패한 실행)은 "엔진" 줄에 모은다 */
function lanesOf(events: readonly TimelineEvent[]): TimelineLane[] {
  const oldestFirst: TimelineEvent[] = events.toSorted((left: TimelineEvent, right: TimelineEvent) =>
    left.at.localeCompare(right.at));
  const byNumber: Map<string, TimelineEvent[]> = Map.groupBy(oldestFirst, (event: TimelineEvent) =>
    event.numberText === "" ? Actor.Engine : event.numberText);
  return [...byNumber].map(([label, laneEvents]) => ({ label: label, events: laneEvents }));
}

/** Jira 타임라인처럼 가로 시간 축 위에 이슈마다 막대를 긋고, 기록을 막대 위의 점으로 찍는다 */
export function TimelineList({ days }: { days: readonly TimelineDay[] }): JSX.Element {
  const events: TimelineEvent[] = days.flatMap((day: TimelineDay) => day.events);
  if (events.length === 0) {
    return <p>아직 기록이 없어요.</p>;
  }
  const times: number[] = events.map(timeOf);
  const start: number = Math.min(...times);
  // 기록이 하나뿐이어도 0 으로 나누지 않도록 1분은 잡는다
  const span: number = Math.max(Math.max(...times) - start, 60000);
  const percent = (time: number): number => ((time - start) / span) * 100;
  const crossesDays: boolean = days.length > 1;
  const ticks: number[] = Array.from({ length: TICK_COUNT }, (_: unknown, index: number) =>
    start + (span * index) / (TICK_COUNT - 1));

  return (
    <div className={styles.chart}>
      <ul className={styles.legend}>
        {Object.values(Actor).map((actor: Actor) => (
          <li key={actor} className={styles.legendItem} data-actor={actor}>{actor}</li>
        ))}
      </ul>
      <div className={styles.scroll}>
        <div className={styles.grid}>
          <div className={styles.axis}>
            {ticks.map((tick: number) => (
              <span key={tick} className={styles.tick} style={{ left: `${percent(tick)}%` }}>
                {tickText(tick, crossesDays)}
              </span>
            ))}
          </div>
          {lanesOf(events).map((lane: TimelineLane) => {
            const laneStart: number = percent(timeOf(lane.events[0]));
            const laneEnd: number = percent(timeOf(lane.events[lane.events.length - 1]));
            const barStyle: CSSProperties = { left: `${laneStart}%`, width: `${laneEnd - laneStart}%` };
            return (
              <div key={lane.label} className={styles.lane}>
                <span className={styles.label}>{lane.label}</span>
                <div className={styles.track}>
                  <span className={styles.bar} style={barStyle} />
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
