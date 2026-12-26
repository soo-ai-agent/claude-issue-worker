import type { JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { TimelineChart } from "@/features/dashboard/components/timeline/timeline-chart";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineDay } from "@/features/dashboard/types/timeline-day";

export function TimelineList({ days, cards }: { readonly days: readonly TimelineDay[]; readonly cards: readonly IssueCard[] }): JSX.Element {
  const events: TimelineEvent[] = days.flatMap((day: TimelineDay): readonly TimelineEvent[] => day.events);
  return events.length === 0 ? <EmptyState title="아직 기록이 없어요." /> : <TimelineChart events={events} cards={cards} />;
}
