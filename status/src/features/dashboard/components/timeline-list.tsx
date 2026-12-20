import { type CSSProperties, type JSX, type RefObject, useEffect, useRef, useState } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { type IssueCard, Progress } from "@/features/dashboard/types/stage";
import {
  Actor, type TimelineDay, type TimelineEvent, type TimelineLane, TimeUnit,
} from "@/features/dashboard/types/timeline-event";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import { toneOfStage } from "@/features/dashboard/utils/status-tone";
import {
  columnStart, columnText, defaultUnit, laneKeyText, timelineLanes, unitLength,
} from "@/features/dashboard/utils/timeline-chart";
import { clockText } from "@/utils/time";
import styles from "@styles/features/dashboard/components/timeline-list.module.css";

const COLUMN_WIDTH_PX: number = 96;

function timeOf(event: TimelineEvent): number {
  return new Date(event.at).getTime();
}

/** 점 색이 누구의 기록인지 뜻하므로, 색과 이름을 나란히 적어 둡니다. */
function ActorLegend(): JSX.Element {
  return (
    <ul className={styles.legend} aria-label="점 색의 뜻">
      {Object.values(Actor).map((actor: Actor) => (
        <li key={actor} className={styles.legendItem}>
          <span className={styles.legendDot} data-actor={actor} aria-hidden="true" />
          {actor}
        </li>
      ))}
    </ul>
  );
}

function LaneLabel({ lane }: { lane: TimelineLane }): JSX.Element {
  // 보드에 카드가 없는 번호(오래된 PR 등)와 엔진 줄은 제목이 없어, 마지막 기록을 흐린 글로 붙여 무슨 줄인지 알린다.
  // PR 이면 번호 앞에 "PR" 을 붙여 이슈 번호와 헷갈리지 않게 한다
  if (lane.card === null) {
    const last: TimelineEvent = lane.events[lane.events.length - 1];
    return (
      <span className={styles.label}>
        <span className={styles.key}>{laneKeyText(lane)}</span>
        <span className={styles.lastText} title={last.text}>{last.text}</span>
      </span>
    );
  }
  return (
    <span className={styles.label}>
      <span className={styles.key}>{lane.key}</span>
      <span className={styles.title}>{lane.card.issue.title}</span>
      <StatusBadge tone={toneOfStage(lane.card.state)} label={STAGE_TEXT[lane.card.state.stage]} />
    </span>
  );
}

export function TimelineList({ days, cards }: { days: readonly TimelineDay[]; cards: readonly IssueCard[] }): JSX.Element {
  const events: TimelineEvent[] = days.flatMap((day: TimelineDay) => day.events);
  if (events.length === 0) {
    return <EmptyState title="아직 기록이 없어요." description="사람이나 Claude 가 이슈에서 무언가 하면 시간 순서로 여기에 쌓여요." />;
  }
  return <TimelineChart events={events} cards={cards} />;
}

function TimelineChart({ events, cards }: { events: TimelineEvent[]; cards: readonly IssueCard[] }): JSX.Element {
  const now: number = Date.now();
  const first: number = Math.min(...events.map(timeOf));
  const [unit, setUnit]: [TimeUnit, (unit: TimeUnit) => void] = useState<TimeUnit>(defaultUnit(first, now));
  const scrollRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);

  const last: number = Math.max(...events.map(timeOf));
  const start: number = columnStart(first, unit);
  // TODO: 칸 수에 상한이 없다. 몇 달 치 기록을 시간 단위로 보면 아주 길어지니, 문제되면 읽는 기간을 자른다
  const columnCount: number = Math.floor((now - start) / unitLength(unit)) + 1;

  // 지금이 아니라 마지막 기록이 보이게 연다. 끝난 이슈는 기록이 오래전이라 오른쪽 끝에는 빈 칸만 있다
  useEffect(() => {
    const scroller: HTMLDivElement | null = scrollRef.current;
    if (scroller !== null) {
      const lastX: number = ((last - start) / (columnCount * unitLength(unit))) * scroller.scrollWidth;
      scroller.scrollLeft = Math.max(0, lastX - scroller.clientWidth * 0.75);
    }
  }, [unit, last, start, columnCount]);
  const columns: number[] = Array.from({ length: columnCount }, (_: unknown, index: number) =>
    start + index * unitLength(unit));
  const gridStyle: CSSProperties = {
    "--column-count": columnCount,
    "--column-width": `${COLUMN_WIDTH_PX}px`,
  } as CSSProperties;

  function leftOf(time: number): string {
    return `${((time - start) / (columnCount * unitLength(unit))) * 100}%`;
  }

  return (
    <div className={styles.chart}>
      <div className={styles.toolbar}>
        <ActorLegend />
        <div className={styles.units} role="group" aria-label="시간 단위">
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
      </div>
      <div className={styles.scroll} ref={scrollRef}>
        <div className={styles.grid} style={gridStyle}>
          <div className={styles.header}>
            <span className={styles.headerLabel}>이슈·PR</span>
            <div className={styles.axis}>
              {columns.map((column: number) => (
                <span key={column} className={styles.tick} style={{ left: leftOf(column) }}>
                  {columnText(column, unit)}
                </span>
              ))}
            </div>
          </div>
          {timelineLanes(events, cards).map((lane: TimelineLane) => (
            <TimelineLaneRow key={lane.key} lane={lane} now={now} leftOf={leftOf} />
          ))}
        </div>
      </div>
    </div>
  );
}

function TimelineLaneRow(
  { lane, now, leftOf }: { lane: TimelineLane; now: number; leftOf: (time: number) => string },
): JSX.Element {
  const laneStart: number = timeOf(lane.events[0]);
  const isRunning: boolean = lane.card !== null && lane.card.state.progress === Progress.RUNNING;
  const laneEnd: number = isRunning ? now : timeOf(lane.events[lane.events.length - 1]);
  const barStyle: CSSProperties = {
    left: leftOf(laneStart),
    width: `calc(${leftOf(laneEnd)} - ${leftOf(laneStart)})`,
  };
  return (
    <div className={styles.lane}>
      <LaneLabel lane={lane} />
      <div className={styles.track}>
        <span className={styles.now} style={{ left: leftOf(now) }} aria-hidden="true" />
        <span className={styles.bar} data-tone={lane.card === null ? null : toneOfStage(lane.card.state)} style={barStyle}>
          {/* 제목이 없는 줄은 왼쪽 칸이 이미 번호를 말하므로 막대에 글을 겹쳐 쓰지 않는다 */}
          {lane.card === null ? null : <span className={styles.barText}>{lane.card.issue.title}</span>}
        </span>
        {lane.events.map((event: TimelineEvent) => {
          const description: string = `${clockText(event.at)} ${event.actor} - ${event.text}`;
          return (
            <a
              key={`${event.at} ${event.url} ${event.text}`}
              className={styles.marker}
              data-actor={event.actor}
              href={event.url}
              style={{ left: leftOf(timeOf(event)) }}
              title={description}
              aria-label={description}
            />
          );
        })}
      </div>
    </div>
  );
}
