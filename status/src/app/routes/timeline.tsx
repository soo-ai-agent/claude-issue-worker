import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { TimelineList } from "@/features/dashboard/components/timeline-list";
import { useGetTimeline } from "@/features/dashboard/hooks/use-get-timeline";
import { createCards } from "@/features/dashboard/utils/stage";
import { repositoryTimelineEvents, timelineDays } from "@/features/dashboard/utils/timeline-events";
import type { TimelineSource } from "@/types/dashboard";

export function TimelineRoute(): JSX.Element {
  const timelineQuery: UseQueryResult<TimelineSource, Error> = useGetTimeline();
  if (timelineQuery.isPending) {
    return <QueryLoading />;
  }
  if (timelineQuery.isLoadingError) {
    return <QueryErrorNotice error={timelineQuery.error} />;
  }
  return (
    <section>
      <PageHeader title="타임라인" description="이슈마다 누가 언제 무엇을 했는지 시간 순서로 보여 줘요. 시간과 일 단위로 바꿔 볼 수 있어요.">{null}</PageHeader>
      <RefetchFailure isRefetchError={timelineQuery.isRefetchError} />
      <TimelineList
        days={timelineDays(repositoryTimelineEvents(timelineQuery.data))}
        cards={createCards(timelineQuery.data.board)}
      />
    </section>
  );
}
