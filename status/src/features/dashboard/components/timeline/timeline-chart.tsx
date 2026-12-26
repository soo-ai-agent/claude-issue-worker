import { type CSSProperties, type JSX, type RefObject, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { ActorLegend } from "@/features/dashboard/components/timeline/actor-legend";
import { TimelineLaneRow } from "@/features/dashboard/components/timeline/timeline-lane-row";
import { COLUMN_WIDTH_PX, type TimelineChartView, useTimelineChart } from "@/features/dashboard/hooks/use-timeline-chart";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { TimelineColumn } from "@/features/dashboard/types/timeline-column";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import { TimeUnit } from "@/features/dashboard/types/time-unit";
import type { TimelineLaneView } from "@/features/dashboard/types/timeline-lane-view";
import styles from "./timeline-list.module.css";

/** 가로 타임라인 표입니다. 왼쪽에 이슈, 오른쪽에 시간 축과 이슈마다 막대 하나를 둡니다. */
export function TimelineChart({ events, cards }: { readonly events: readonly TimelineEvent[]; readonly cards: readonly IssueCard[] }): JSX.Element {
  const view: TimelineChartView = useTimelineChart(events, cards);
  const scrollRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  const columnCount: number = view.columns.length;

  // 지금이 아니라 마지막 기록이 보이게 연다. 끝난 이슈는 기록이 오래전이라 오른쪽 끝에는 빈 칸만 있다.
  // 스크롤 위치는 React 가 그리지 않는 값이라 ref 로 맞춘다. 표의 너비는 칸 수(columnCount)를 따라 바뀐다
  useEffect((): void => {
    const scroller: HTMLDivElement | null = scrollRef.current;
    if (scroller !== null) {
      scroller.scrollLeft = Math.max(0, view.lastRatio * scroller.scrollWidth - scroller.clientWidth * 0.75);
    }
  }, [view.lastRatio, columnCount]);

  // 칸 수와 자리는 기록에서 세는 값이라 CSS 파일에 적을 수 없다. 자리마다 style 로 넘긴다
  const gridStyle: CSSProperties = { "--column-count": columnCount, "--column-width": `${COLUMN_WIDTH_PX}px` } as CSSProperties;
  return (
    <div className={styles.chart}>
      <div className={styles.toolbar}>
        <ActorLegend />
        <div className={styles.units} role="group" aria-label="시간 단위">
          {Object.values(TimeUnit).map((option: TimeUnit): JSX.Element => (
            <Button key={option} className={styles.unitButton} aria-pressed={view.unit === option} onClick={(): void => view.changeUnit(option)}>{option}</Button>
          ))}
        </div>
      </div>
      <div className={styles.scroll} ref={scrollRef}>
        <div className={styles.grid} style={gridStyle}>
          <div className={styles.header}>
            <span className={styles.headerLabel}>이슈·PR</span>
            <div className={styles.axis}>
              {view.columns.map((column: TimelineColumn): JSX.Element => <span key={column.start} className={styles.tick} style={{ left: column.left }}>{column.text}</span>)}
            </div>
          </div>
          {view.lanes.map((lane: TimelineLaneView): JSX.Element => <TimelineLaneRow key={lane.lane.key} view={lane} nowLeft={view.nowLeft} />)}
        </div>
      </div>
    </div>
  );
}
