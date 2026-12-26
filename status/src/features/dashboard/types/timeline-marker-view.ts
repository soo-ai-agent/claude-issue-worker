import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";

export interface TimelineMarkerView {
  readonly left: string;
  readonly events: readonly TimelineEvent[];
}
