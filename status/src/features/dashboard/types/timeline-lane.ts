import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";

export interface TimelineLane {
  readonly key: string;
  readonly card: IssueCard | null;
  readonly events: TimelineEvent[];
}
