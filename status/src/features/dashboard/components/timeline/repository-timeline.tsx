import type { JSX, ReactNode } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { TimelineList } from "@/features/dashboard/components/timeline/timeline-list";
import { type RepositoryTimelineView, useRepositoryTimeline } from "@/features/dashboard/hooks/use-repository-timeline";

/** 저장소 전체의 타임라인입니다. header 는 화면이 넘긴 화면 머리이고, 다 읽은 뒤에 내용과 함께 그려져요. */
export function RepositoryTimeline({ header }: { readonly header: ReactNode }): JSX.Element {
  const view: RepositoryTimelineView = useRepositoryTimeline();
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <section>
      {header}
      <RefetchFailure isRefetchError={view.isRefetchError} />
      <TimelineList days={view.days} cards={view.cards} />
    </section>
  );
}
