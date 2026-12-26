import { useState } from "react";

import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { Progress } from "@/features/dashboard/types/progress";
import type { TimelineColumn } from "@/features/dashboard/types/timeline-column";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineLane } from "@/features/dashboard/types/timeline-lane";
import { TimeUnit } from "@/features/dashboard/types/time-unit";
import type { TimelineLaneView } from "@/features/dashboard/types/timeline-lane-view";
import type { TimelineMarkerView } from "@/features/dashboard/types/timeline-marker-view";
import { columnStart, columnText, defaultUnit, markerGroups, timelineLanes, unitLength } from "@/features/dashboard/utils/timeline-chart";

export const COLUMN_WIDTH_PX: number = 96;
const MARKER_GAP_PX: number = 24;

export interface TimelineChartView {
  readonly unit: TimeUnit;
  readonly changeUnit: (unit: TimeUnit) => void;
  readonly columns: readonly TimelineColumn[];
  readonly nowLeft: string;
  readonly lastRatio: number;
  readonly lanes: readonly TimelineLaneView[];
}

function timeOf(event: TimelineEvent): number {
  return new Date(event.at).getTime();
}

export function useTimelineChart(events: readonly TimelineEvent[], cards: readonly IssueCard[]): TimelineChartView {
  const now: number = Date.now();
  const first: number = Math.min(...events.map(timeOf));
  const last: number = Math.max(...events.map(timeOf));
  const [unit, setUnit] = useState<TimeUnit>((): TimeUnit => defaultUnit(first, now));
  const start: number = columnStart(first, unit);
  // TODO: 칸 수에 상한이 없다. 기록이 길어 표가 너무 넓어지면 읽는 기간을 자른다
  const columnCount: number = Math.floor((now - start) / unitLength(unit)) + 1;
  const markerGap: number = (unitLength(unit) * MARKER_GAP_PX) / COLUMN_WIDTH_PX;

  function ratioOf(time: number): number {
    return (time - start) / (columnCount * unitLength(unit));
  }

  function leftOf(time: number): string {
    return `${ratioOf(time) * 100}%`;
  }

  function columnOf(_: unknown, index: number): TimelineColumn {
    const time: number = start + index * unitLength(unit);
    return { start: time, text: columnText(time, unit), left: leftOf(time) };
  }

  function laneViewOf(lane: TimelineLane): TimelineLaneView {
    const isRunning: boolean = lane.card !== null && lane.card.state.progress === Progress.RUNNING;
    const barLeft: string = leftOf(timeOf(lane.events[0]));
    const barEnd: string = leftOf(isRunning ? now : timeOf(lane.events[lane.events.length - 1]));
    return {
      lane: lane,
      barLeft: barLeft,
      barWidth: `calc(${barEnd} - ${barLeft})`,
      markers: markerGroups(lane.events, markerGap).map((group: TimelineEvent[]): TimelineMarkerView => ({ left: leftOf(timeOf(group[0])), events: group })),
    };
  }

  return {
    unit: unit,
    changeUnit: setUnit,
    columns: Array.from({ length: columnCount }, columnOf),
    nowLeft: leftOf(now),
    lastRatio: ratioOf(last),
    lanes: timelineLanes(events, cards).map(laneViewOf),
  };
}
