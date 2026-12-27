import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";

export interface TimelineDay {
  day: string;
  events: TimelineEvent[];
}
