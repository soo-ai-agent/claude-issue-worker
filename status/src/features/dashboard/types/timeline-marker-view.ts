import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";

export interface TimelineMarkerView {
  readonly leftPercent: string;
  readonly events: readonly TimelineEvent[];
}
