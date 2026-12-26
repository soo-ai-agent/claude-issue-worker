import type { TimelineLane } from "@/features/dashboard/types/timeline-lane";
import type { TimelineMarkerView } from "@/features/dashboard/types/timeline-marker-view";

export interface TimelineLaneView {
  readonly lane: TimelineLane;
  readonly barLeft: string;
  readonly barWidth: string;
  readonly markers: readonly TimelineMarkerView[];
}
