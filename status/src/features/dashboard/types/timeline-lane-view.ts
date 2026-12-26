import type { TimelineLane } from "@/features/dashboard/types/timeline-lane";
import type { TimelineMarkerView } from "@/features/dashboard/types/timeline-marker-view";

/** 타임라인 표의 한 줄이 그릴 값입니다. */
export interface TimelineLaneView {
  readonly lane: TimelineLane;
  // 막대의 자리와 너비. CSS 의 left, width 값
  readonly barLeft: string;
  readonly barWidth: string;
  readonly markers: readonly TimelineMarkerView[];
}
