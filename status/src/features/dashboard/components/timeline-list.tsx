import { type CSSProperties, type JSX, useEffect, useRef, useState } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { type IssueCard, Progress } from "@/features/dashboard/types/stage";
import { Actor, type TimelineDay, type TimelineEvent } from "@/features/dashboard/types/timeline-event";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import { toneOfStage } from "@/features/dashboard/utils/status-tone";
import { clockText } from "@/utils/time";
import styles from "@styles/features/dashboard/components/timeline-list.module.css";

const HOUR_MS: number = 3600000;
const DAY_MS: number = 24 * HOUR_MS;
// 칸 하나의 너비. CSS 의 세로 눈금선 간격(--column-width)도 이 값을 쓴다
const COLUMN_WIDTH_PX: number = 96;

enum TimeUnit {
  Hour = "시간",
  Day = "일",
}

interface TimelineLane {
  readonly key: string;
  readonly card: IssueCard | null;
  readonly events: TimelineEvent[];
}

function timeOf(event: TimelineEvent): number {
  return new Date(event.at).getTime();
}

/** 칸의 시작으로 내립니다. 일 단위는 이 브라우저 시간대의 자정입니다 */
function floorTo(time: number, unit: TimeUnit): number {
  const date: Date = new Date(time);
  if (unit === TimeUnit.Day) {
    date.setHours(0, 0, 0, 0);
  } else {
    date.setMinutes(0, 0, 0);
  }
  return date.getTime();
}

function columnText(time: number, unit: TimeUnit): string {
  const date: Date = new Date(time);
  const day: string = `${date.getMonth() + 1}/${date.getDate()}`;
  if (unit === TimeUnit.Day || date.getHours() === 0) {
    return day;
  }
  return clockText(date.toISOString());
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
  const first: number = Math.min(...events.map(timeOf));
  return <TimelineChart events={events} cards={cards} first={first} now={now} />;
}

function TimelineChart(
  { events, cards, first, now }: { events: TimelineEvent[]; cards: readonly IssueCard[]; first: number; now: number },
): JSX.Element {
  // 기록이 이틀 안이면 시간 단위로 연다
  const [unit, setUnit] = useState<TimeUnit>(now - first <= 2 * DAY_MS ? TimeUnit.Hour : TimeUnit.Day);
  const scrollRef = useRef<HTMLDivElement>(null);
  const unitMs: number = unit === TimeUnit.Day ? DAY_MS : HOUR_MS;
  const start: number = floorTo(first, unit);
  // 오른쪽 끝은 "지금" 이 들어 있는 칸의 끝이다
  // ponytail: 칸 수에 상한 없음. 몇 달 치 기록을 시간 단위로 보면 아주 길어진다. 문제되면 기간을 잘라 읽는다
  const columnCount: number = Math.floor((now - start) / unitMs) + 1;
  const span: number = columnCount * unitMs;
  const percent = (time: number): number => ((time - start) / span) * 100;
  const columns: number[] = Array.from({ length: columnCount }, (_: unknown, index: number) => start + index * unitMs);

  // 처음 열 때와 단위를 바꿀 때 "지금" 이 보이도록 오른쪽 끝으로 민다
  useEffect(() => {
    if (scrollRef.current !== null) {
      scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
    }
  }, [unit]);

  return (
    <div className={styles.chart}>
      <div className={styles.toolbar} role="group" aria-label="시간 단위">
        {Object.values(TimeUnit).map((option: TimeUnit) => (
          <button
            key={option}
            type="button"
            className={styles.unitButton}
            aria-pressed={unit === option}
            onClick={() => setUnit(option)}
          >
            {option}
          </button>
        ))}
      </div>
      <div className={styles.scroll} ref={scrollRef}>
        <div
          className={styles.grid}
          style={{ "--column-count": columnCount, "--column-width": `${COLUMN_WIDTH_PX}px` } as CSSProperties}
        >
          <div className={styles.header}>
            <span className={styles.headerLabel}>이슈</span>
            <div className={styles.axis}>
              {columns.map((column: number) => (
                <span key={column} className={styles.tick} style={{ left: `${percent(column)}%` }}>
                  {columnText(column, unit)}
                </span>
              ))}
            </div>
          </div>
          {lanesOf(events, cards).map((lane: TimelineLane) => {
            const laneFirst: number = timeOf(lane.events[0]);
            // 도는 중인 이슈는 막대가 지금까지 이어진다
            const laneLast: number = lane.card?.state.progress === Progress.Running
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
                    style={{ left: `${percent(laneFirst)}%`, width: `${percent(laneLast) - percent(laneFirst)}%` }}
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
