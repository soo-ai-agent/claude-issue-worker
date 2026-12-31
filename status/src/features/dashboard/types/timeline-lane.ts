import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";

export interface TimelineLane {
  key: string;
  card: IssueCard | null;
  events: TimelineEvent[];
}
