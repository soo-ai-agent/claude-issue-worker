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

// 칸 하나의 가장 좁은 너비. 표의 너비(--column-width)와 겹치는 점을 묶는 기준이 함께 쓴다
export const COLUMN_WIDTH_PX: number = 96;
// 점 하나가 차지하는 너비(수가 적힌 묶음 점과 그 둘레의 누르는 자리까지). 이보다 가까운 기록은 서로 덮여 누를 수 없으므로 한 점으로 묶는다
const MARKER_GAP_PX: number = 24;

export interface TimelineChartView {
  readonly unit: TimeUnit;
  readonly changeUnit: (unit: TimeUnit) => void;
  readonly columns: readonly TimelineColumn[];
  readonly nowLeft: string;
  // 마지막 기록이 표의 어디쯤인지(0 ~ 1)
  readonly lastRatio: number;
  readonly lanes: readonly TimelineLaneView[];
}

function timeOf(event: TimelineEvent): number {
  return new Date(event.at).getTime();
}

/** 타임라인 표가 그릴 값입니다. 고른 시간 단위로 칸, 막대, 점의 자리를 셉니다. events 는 하나 이상이어야 해요. */
export function useTimelineChart(events: readonly TimelineEvent[], cards: readonly IssueCard[]): TimelineChartView {
  const now: number = Date.now();
  const first: number = Math.min(...events.map(timeOf));
  const last: number = Math.max(...events.map(timeOf));
  const [unit, setUnit] = useState<TimeUnit>((): TimeUnit => defaultUnit(first, now));
  const start: number = columnStart(first, unit);
  // TODO: 칸 수에 상한이 없다. 몇 달 치 기록을 시간 단위로 보면 아주 길어지니, 문제되면 읽는 기간을 자른다
  const columnCount: number = Math.floor((now - start) / unitLength(unit)) + 1;
  // ponytail: 칸이 적어 표가 화면 너비까지 늘어나면 칸이 96px 보다 넓지만, 좁을 때 기준으로 묶는다(덜 묶일 일은 없다)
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
    // 도는 이슈의 막대는 지금까지 이어진다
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
