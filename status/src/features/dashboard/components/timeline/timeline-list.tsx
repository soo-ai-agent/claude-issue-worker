import { type CSSProperties, useEffect, useRef, useState, type JSX, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { TimelineLaneRow } from "@/features/dashboard/components/timeline/timeline-lane-row";
import styles from "@/features/dashboard/components/timeline/timeline-list.module.css";
import { Actor } from "@/features/dashboard/types/actor";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { TimeUnit } from "@/features/dashboard/types/time-unit";
import type { TimelineDay } from "@/features/dashboard/types/timeline-day";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineLane } from "@/features/dashboard/types/timeline-lane";
import { type TimeAxis, getAxisPercent, getAxisRatio, getDefaultUnit, makeColumnText, makeTimeAxis, makeTimelineLanes } from "@/features/dashboard/utils/timeline-chart";

const COLUMN_WIDTH_PX: number = 96;
const MIN_MARKER_GAP_PX: number = 24;
const LAST_EVENT_SCREEN_RATIO: number = 0.75;

export function TimelineList({ days, cards }: { days: TimelineDay[]; cards: IssueCard[] }): JSX.Element {
  const events: TimelineEvent[] = days.flatMap((day: TimelineDay): TimelineEvent[] => day.events);
  if (events.length === 0) {
    return <EmptyState title="아직 기록이 없어요." />;
  }
  return <TimelineChart events={events} cards={cards} />;
}

function TimelineChart({ events, cards }: { events: TimelineEvent[]; cards: IssueCard[] }): JSX.Element {
  const now: number = Date.now();
  const times: number[] = events.map((event: TimelineEvent): number => Date.parse(event.time));
  const firstTime: number = Math.min(...times);
  const lastTime: number = Math.max(...times);

  const [unit, setUnit] = useState<TimeUnit>((): TimeUnit => getDefaultUnit(firstTime, now));
  const axis: TimeAxis = makeTimeAxis(firstTime, now, unit);
  const lastEventRatio: number = getAxisRatio(axis, lastTime);
  const minMarkerGapMs: number = (axis.unitLength * MIN_MARKER_GAP_PX) / COLUMN_WIDTH_PX;

  const scrollRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  useEffect((): void => {
    const scroller: HTMLDivElement | null = scrollRef.current;
    if (scroller !== null) {
      const lastEventLeft: number = lastEventRatio * scroller.scrollWidth;
      const screenLeft: number = lastEventLeft - scroller.clientWidth * LAST_EVENT_SCREEN_RATIO;
      scroller.scrollLeft = Math.max(0, screenLeft);
    }
  }, [lastEventRatio, axis.columnCount]);

  const gridStyle: CSSProperties = {
    "--column-count": axis.columnCount,
    "--column-width": `${COLUMN_WIDTH_PX}px`,
  } as CSSProperties;
  return (
    <div className={styles.chart}>
      <div className={styles.toolbar}>
        <ActorLegend />
        <div className={styles.units} role="group" aria-label="시간 단위">
          {Object.values(TimeUnit).map(
            (option: TimeUnit): JSX.Element => (
              <Button key={option} className={styles.unitButton} aria-pressed={unit === option} onClick={(): void => setUnit(option)}>
                {option}
              </Button>
            ),
          )}
        </div>
      </div>
      <div className={styles.scroll} ref={scrollRef}>
        <div className={styles.grid} style={gridStyle}>
          <div className={styles.header}>
            <span className={styles.headerLabel}>이슈·PR</span>
            <AxisLabels axis={axis} unit={unit} />
          </div>
          {makeTimelineLanes(events, cards).map(
            (lane: TimelineLane): JSX.Element => (
              <TimelineLaneRow key={lane.key} lane={lane} axis={axis} now={now} minMarkerGapMs={minMarkerGapMs} />
            ),
          )}
        </div>
      </div>
    </div>
  );
}

function ActorLegend(): JSX.Element {
  return (
    <ul className={styles.legend} aria-label="점 색의 뜻">
      {Object.values(Actor).map(
        (actor: Actor): JSX.Element => (
          <li key={actor} className={styles.legendItem}>
            <span className={styles.legendDot} data-actor={actor} aria-hidden="true" />
            {actor}
          </li>
        ),
      )}
    </ul>
  );
}

function AxisLabels({ axis, unit }: { axis: TimeAxis; unit: TimeUnit }): JSX.Element {
  const columnTimes: number[] = [];
  for (let index: number = 0; index < axis.columnCount; index++) {
    columnTimes.push(axis.startTime + index * axis.unitLength);
  }
  return (
    <div className={styles.axis}>
      {columnTimes.map(
        (time: number): JSX.Element => (
          <span key={time} className={styles.tick} style={{ left: getAxisPercent(axis, time) }}>
            {makeColumnText(time, unit)}
          </span>
        ),
      )}
    </div>
  );
}
