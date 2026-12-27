import { type CSSProperties, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { ActorLegend } from "@/features/dashboard/components/timeline/actor-legend";
import { TimelineLaneRow } from "@/features/dashboard/components/timeline/timeline-lane-row";
import { COLUMN_WIDTH_PX, useTimelineChart } from "@/features/dashboard/hooks/use-timeline-chart";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import { TimeUnit } from "@/features/dashboard/types/time-unit";
import styles from "./timeline-list.module.css";

const LAST_EVENT_SCREEN_RATIO = 0.75;

export function TimelineChart({ events, cards }: { events: TimelineEvent[]; cards: IssueCard[] }) {
  const view = useTimelineChart(events, cards);
  const scrollRef = useRef<HTMLDivElement>(null);
  const columnCount = view.columns.length;

  useEffect(() => {
    const scroller = scrollRef.current;
    if (scroller !== null) {
      scroller.scrollLeft = Math.max(
        0,
        view.lastEventRatio * scroller.scrollWidth - scroller.clientWidth * LAST_EVENT_SCREEN_RATIO,
      );
    }
  }, [view.lastEventRatio, columnCount]);

  const gridStyle: CSSProperties = {
    "--column-count": columnCount,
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
              aria-pressed={view.unit === option}
              onClick={() => view.changeUnit(option)}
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
            <div className={styles.axis}>
              {view.columns.map((column) => (
                <span
                  key={column.start}
                  className={styles.tick}
                  style={{ left: column.leftPercent }}
                >
                  {column.text}
                </span>
              ))}
            </div>
          </div>
          {view.lanes.map((lane) => (
            <TimelineLaneRow key={lane.lane.key} view={lane} nowLeft={view.nowLeft} />
          ))}
        </div>
      </div>
    </div>
  );
}
