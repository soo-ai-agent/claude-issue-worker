import type { JSX } from "react";
import type { TimelineSource } from "@/types/timeline-source";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import { type UseQueryResult } from "@tanstack/react-query";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { TimelineList } from "@/features/dashboard/components/timeline/timeline-list";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { groupEventsByDay, makeRepositoryTimelineEvents } from "@/features/dashboard/utils/timeline-events";
import { PageContainer } from "@/components/layouts/page-container";
import { useGetTimeline } from "@/features/dashboard/hooks/use-get-timeline";

export function TimelineRoute(): JSX.Element {
  return (
    <PageContainer>
      <TimelineContent />
    </PageContainer>
  );
}

function TimelineContent(): JSX.Element {
  const timelineQuery: UseQueryResult<TimelineSource, Error> = useGetTimeline();
  if (timelineQuery.isPending) {
    return <QueryLoading />;
  }
  if (timelineQuery.isLoadingError) {
    return <QueryErrorNotice error={timelineQuery.error} />;
  }
  const events: TimelineEvent[] = makeRepositoryTimelineEvents(timelineQuery.data);
  return (
    <section>
      <PageHeader title="타임라인" description="이슈마다 언제 무슨 일이 있었는지 점으로 보여요." />
      <RefetchFailure isRefetchError={timelineQuery.isRefetchError} />
      <TimelineList days={groupEventsByDay(events)} cards={makeIssueCards(timelineQuery.data.board)} />
    </section>
  );
}
