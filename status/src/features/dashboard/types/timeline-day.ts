import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";

export interface TimelineDay {
  readonly day: string;
  readonly events: readonly TimelineEvent[];
}
