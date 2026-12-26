import type { JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { TimelineChart } from "@/features/dashboard/components/timeline/timeline-chart";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineDay } from "@/features/dashboard/types/timeline-day";

/** 날짜별 기록을 이슈마다 한 줄인 표로 보여 줍니다. */
export function TimelineList({ days, cards }: { readonly days: readonly TimelineDay[]; readonly cards: readonly IssueCard[] }): JSX.Element {
  const events: TimelineEvent[] = days.flatMap((day: TimelineDay): readonly TimelineEvent[] => day.events);
  // 무엇이 쌓이는지는 화면이나 구획 설명이 이미 말하므로 빈 상태는 한 줄만 둔다
  return events.length === 0 ? <EmptyState title="아직 기록이 없어요." /> : <TimelineChart events={events} cards={cards} />;
}
