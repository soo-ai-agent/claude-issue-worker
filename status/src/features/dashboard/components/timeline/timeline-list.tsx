import { type CSSProperties, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { TimelineLaneRow } from "@/features/dashboard/components/timeline/timeline-lane-row";
import styles from "@/features/dashboard/components/timeline/timeline-list.module.css";
import {
  Actor,
  type IssueCard,
  type TimelineDay,
  type TimelineEvent,
  TimeUnit,
} from "@/features/dashboard/types";
import {
  type TimeAxis,
  getAxisPercent,
  getAxisRatio,
  getDefaultUnit,
  makeColumnText,
  makeTimeAxis,
  makeTimelineLanes,
} from "@/features/dashboard/utils/timeline-chart";

const COLUMN_WIDTH_PX = 96;
const MIN_MARKER_GAP_PX = 24;
const LAST_EVENT_SCREEN_RATIO = 0.75;

export function TimelineList({ days, cards }: { days: TimelineDay[]; cards: IssueCard[] }) {
  const events = days.flatMap((day) => day.events);
  if (events.length === 0) {
    return <EmptyState title="아직 기록이 없어요." />;
  }
  return <TimelineChart events={events} cards={cards} />;
}

function TimelineChart({ events, cards }: { events: TimelineEvent[]; cards: IssueCard[] }) {
  const now = Date.now();
  const times = events.map((event) => Date.parse(event.time));
  const firstTime = Math.min(...times);
  const lastTime = Math.max(...times);

  const [unit, setUnit] = useState(() => getDefaultUnit(firstTime, now));
  const axis = makeTimeAxis(firstTime, now, unit);
  const lastEventRatio = getAxisRatio(axis, lastTime);
  const minMarkerGapMs = (axis.unitLength * MIN_MARKER_GAP_PX) / COLUMN_WIDTH_PX;

  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scroller = scrollRef.current;
    if (scroller !== null) {
      const lastEventLeft = lastEventRatio * scroller.scrollWidth;
      const screenLeft = lastEventLeft - scroller.clientWidth * LAST_EVENT_SCREEN_RATIO;
      scroller.scrollLeft = Math.max(0, screenLeft);
    }
  }, [lastEventRatio, axis.columnCount]);

  const gridStyle = {
    "--column-count": axis.columnCount,
    "--column-width": `${COLUMN_WIDTH_PX}px`,
  } as CSSProperties;
  return (
    <div className={styles.chart}>
      <div className={styles.toolbar}>
        <ActorLegend />
        <div className={styles.units} role="group" aria-label="시간 단위">
          {Object.values(TimeUnit).map((option) => (
            <Button
              key={option}
              className={styles.unitButton}
              aria-pressed={unit === option}
              onClick={() => setUnit(option)}
            >
              {option}
            </Button>
          ))}
        </div>
      </div>
      <div className={styles.scroll} ref={scrollRef}>
        <div className={styles.grid} style={gridStyle}>
          <div className={styles.header}>
            <span className={styles.headerLabel}>이슈·PR</span>
            <AxisLabels axis={axis} unit={unit} />
          </div>
          {makeTimelineLanes(events, cards).map((lane) => (
            <TimelineLaneRow
              key={lane.key}
              lane={lane}
              axis={axis}
              now={now}
              minMarkerGapMs={minMarkerGapMs}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function ActorLegend() {
  return (
    <ul className={styles.legend} aria-label="점 색의 뜻">
      {Object.values(Actor).map((actor) => (
        <li key={actor} className={styles.legendItem}>
          <span className={styles.legendDot} data-actor={actor} aria-hidden="true" />
          {actor}
        </li>
      ))}
    </ul>
  );
}

function AxisLabels({ axis, unit }: { axis: TimeAxis; unit: TimeUnit }) {
  const columnTimes: number[] = [];
  for (let index = 0; index < axis.columnCount; index++) {
    columnTimes.push(axis.startTime + index * axis.unitLength);
  }
  return (
    <div className={styles.axis}>
      {columnTimes.map((time) => (
        <span key={time} className={styles.tick} style={{ left: getAxisPercent(axis, time) }}>
          {makeColumnText(time, unit)}
        </span>
      ))}
    </div>
  );
}
