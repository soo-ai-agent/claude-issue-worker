import { useState } from "react";

import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { Progress } from "@/features/dashboard/types/progress";
import type { TimelineColumn } from "@/features/dashboard/types/timeline-column";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineLane } from "@/features/dashboard/types/timeline-lane";
import { TimeUnit } from "@/features/dashboard/types/time-unit";
import type { TimelineLaneView } from "@/features/dashboard/types/timeline-lane-view";
import type { TimelineMarkerView } from "@/features/dashboard/types/timeline-marker-view";
import { getColumnStart, makeColumnText, getDefaultUnit, groupNearEvents, makeTimelineLanes, getUnitLength } from "@/features/dashboard/utils/timeline-chart";

export const COLUMN_WIDTH_PX = 96;
const MIN_MARKER_GAP_PX = 24;

export interface TimelineChartView {
  readonly unit: TimeUnit;
  readonly changeUnit: (unit: TimeUnit) => void;
  readonly columns: readonly TimelineColumn[];
  readonly nowLeft: string;
  readonly lastEventRatio: number;
  readonly lanes: readonly TimelineLaneView[];
}

function getEventTime(event: TimelineEvent): number {
  return new Date(event.time).getTime();
}

export function useTimelineChart(events: readonly TimelineEvent[], cards: readonly IssueCard[]): TimelineChartView {
  const now = Date.now();
  const firstTime = Math.min(...events.map(getEventTime));
  const lastTime = Math.max(...events.map(getEventTime));
  const [unit, setUnit] = useState<TimeUnit>(() => getDefaultUnit(firstTime, now));
  const startTime = getColumnStart(firstTime, unit);
  // TODO: 칸 수에 상한이 없다. 기록이 길어 표가 너무 넓어지면 읽는 기간을 자른다
  const columnCount = Math.floor((now - startTime) / getUnitLength(unit)) + 1;
  const markerGap = (getUnitLength(unit) * MIN_MARKER_GAP_PX) / COLUMN_WIDTH_PX;

  function getRatio(time: number): number {
    return (time - startTime) / (columnCount * getUnitLength(unit));
  }

  function getLeftPercent(time: number): string {
    return `${getRatio(time) * 100}%`;
  }

  function makeColumn(_: unknown, index: number): TimelineColumn {
    const time = startTime + index * getUnitLength(unit);
    return { start: time, text: makeColumnText(time, unit), leftPercent: getLeftPercent(time) };
  }

  function makeLaneView(lane: TimelineLane): TimelineLaneView {
    const isRunning = lane.card !== null && lane.card.state.progress === Progress.RUNNING;
    const barLeft = getLeftPercent(getEventTime(lane.events[0]));
    const barEnd = getLeftPercent(isRunning ? now : getEventTime(lane.events[lane.events.length - 1]));
    return {
      lane: lane,
      barLeft: barLeft,
      barWidth: `calc(${barEnd} - ${barLeft})`,
      markers: groupNearEvents(lane.events, markerGap).map((group): TimelineMarkerView => ({
        leftPercent: getLeftPercent(getEventTime(group[0])),
        events: group,
      })),
    };
  }

  return {
    unit: unit,
    changeUnit: setUnit,
    columns: Array.from({ length: columnCount }, makeColumn),
    nowLeft: getLeftPercent(now),
    lastEventRatio: getRatio(lastTime),
    lanes: makeTimelineLanes(events, cards).map(makeLaneView),
  };
}
