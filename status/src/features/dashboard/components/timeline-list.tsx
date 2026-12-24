import { type CSSProperties, type JSX, type RefObject, useEffect, useId, useRef, useState } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { type IssueCard, Progress } from "@/features/dashboard/types/stage";
import {
  Actor, type TimelineDay, type TimelineEvent, type TimelineLane, TimeUnit,
} from "@/features/dashboard/types/timeline-event";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import { toneOfStage } from "@/features/dashboard/utils/status-tone";
import {
  columnStart, columnText, defaultUnit, laneKeyText, markerGroups, timelineLanes, unitLength,
} from "@/features/dashboard/utils/timeline-chart";
import { clockText } from "@/utils/time";
import styles from "@styles/features/dashboard/components/timeline-list.module.css";

const COLUMN_WIDTH_PX: number = 96;
// 점 하나가 차지하는 너비(수가 적힌 묶음 점과 그 둘레의 누르는 자리까지). 이보다 가까운 기록은 서로 덮여 누를 수 없으므로 한 점으로 묶는다
const MARKER_GAP_PX: number = 24;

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
    // 무엇이 쌓이는지는 화면이나 구획 설명이 이미 말하므로 빈 상태는 한 줄만 둔다
    return <EmptyState title="아직 기록이 없어요." />;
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
            <TimelineLaneRow
              key={lane.key}
              lane={lane}
              now={now}
              // ponytail: 칸이 적어 표가 화면 너비까지 늘어나면 칸이 96px 보다 넓지만, 좁을 때 기준으로 묶는다(덜 묶일 일은 없다)
              markerGap={(unitLength(unit) * MARKER_GAP_PX) / COLUMN_WIDTH_PX}
              leftOf={leftOf}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function eventText(event: TimelineEvent): string {
  return `${clockText(event.at)} ${event.actor} - ${event.text}`;
}

function TimelineLaneRow(
  { lane, now, markerGap, leftOf }: {
    lane: TimelineLane;
    now: number;
    markerGap: number;
    leftOf: (time: number) => string;
  },
): JSX.Element {
  const laneId: string = useId();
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
        {/* 제목은 왼쪽 칸이 늘 붙어 보여 주므로 막대에 같은 글을 겹쳐 쓰지 않는다 */}
        <span className={styles.bar} data-tone={lane.card === null ? null : toneOfStage(lane.card.state)} style={barStyle} />
        {markerGroups(lane.events, markerGap).map((group: TimelineEvent[], index: number) => {
          const first: TimelineEvent = group[0];
          const markerStyle: CSSProperties = { left: leftOf(timeOf(first)) };
          if (group.length === 1) {
            return (
              <a
                key={`${first.at} ${first.url} ${first.text}`}
                className={styles.marker}
                data-actor={first.actor}
                href={first.url}
                style={markerStyle}
                title={eventText(first)}
                aria-label={eventText(first)}
              />
            );
          }
          return (
            <MarkerGroup
              key={`${first.at} ${first.url} ${first.text}`}
              id={`${laneId}-${index}`}
              laneName={laneKeyText(lane)}
              events={group}
              style={markerStyle}
            />
          );
        })}
      </div>
    </div>
  );
}

/** 겹치는 기록 여럿을 수가 적힌 점 하나로 그리고, 누르면 그 기록을 목록으로 띄웁니다. */
function MarkerGroup(
  { id, laneName, events, style }: { id: string; laneName: string; events: TimelineEvent[]; style: CSSProperties },
): JSX.Element {
  const summary: string = `${clockText(events[0].at)}부터 기록 ${events.length}개`;
  return (
    <>
      <button
        type="button"
        className={`${styles.marker} ${styles.group}`}
        style={style}
        title={`${summary}. 누르면 목록이 나와요`}
        aria-label={`${summary} 보기`}
        popoverTarget={id}
      >
        {events.length}
      </button>
      {/* ponytail: 점 옆에 붙이지 않고 화면 가운데에 띄운다. 브라우저 기본 popover 라 Esc 와 바깥 누르기로 닫힌다 */}
      <div id={id} className={styles.popover} popover="auto" aria-label={`${laneName} ${summary}`}>
        <div className={styles.popoverHead}>
          <strong><span className="data">{laneName}</span> 기록 <span className="data">{events.length}</span>개</strong>
          <button type="button" popoverTarget={id} popoverTargetAction="hide">닫기</button>
        </div>
        <ul className={styles.popoverList}>
          {events.map((event: TimelineEvent) => (
            <li key={`${event.at} ${event.url} ${event.text}`}>
              <a className={styles.popoverItem} href={event.url}>
                <span className={styles.legendDot} data-actor={event.actor} aria-hidden="true" />
                <span className={styles.popoverTime}>{clockText(event.at)}</span>
                <span className={styles.popoverActor}>{event.actor}</span>
                <span className={styles.popoverText}>{event.text}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
