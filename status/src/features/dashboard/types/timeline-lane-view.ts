import type { TimelineLane } from "@/features/dashboard/types/timeline-lane";
import type { TimelineMarkerView } from "@/features/dashboard/types/timeline-marker-view";

export interface TimelineLaneView {
  lane: TimelineLane;
  barLeft: string;
  barWidth: string;
  markers: TimelineMarkerView[];
}
