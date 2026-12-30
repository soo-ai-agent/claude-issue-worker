// 「타임라인」 화면. 저장소의 모든 이슈와 PR 에서 일어난 일을 시간 순서로 보여 준다
import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { timelineOptions } from "@/features/dashboard/api/timeline";
import { TimelineList } from "@/features/dashboard/components/timeline/timeline-list";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import {
  groupEventsByDay,
  makeRepositoryTimelineEvents,
} from "@/features/dashboard/utils/timeline-events";

export function TimelineRoute() {
  const timelineQuery = useQuery(timelineOptions());
  if (timelineQuery.isPending) {
    return <QueryLoading />;
  }
  if (timelineQuery.isLoadingError) {
    return <QueryErrorNotice error={timelineQuery.error} />;
  }
  const events = makeRepositoryTimelineEvents(timelineQuery.data);
  return (
    <section>
      <PageHeader title="타임라인" description="이슈마다 언제 무슨 일이 있었는지 점으로 보여요." />
      <RefetchFailure isRefetchError={timelineQuery.isRefetchError} />
      <TimelineList
        days={groupEventsByDay(events)}
        cards={makeIssueCards(timelineQuery.data.board)}
      />
    </section>
  );
}
