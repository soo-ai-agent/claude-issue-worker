import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";

export interface TimelineMarkerView {
  leftPercent: string;
  events: TimelineEvent[];
}
