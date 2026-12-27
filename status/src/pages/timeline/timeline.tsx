import { PageHeader } from "@/components/layouts/page-header";
import { RepositoryTimeline } from "@/features/dashboard/components/timeline/repository-timeline";

export function TimelineRoute() {
  return <RepositoryTimeline header={<PageHeader title="타임라인" />} />;
}
