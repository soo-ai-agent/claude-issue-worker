import { useParams } from "react-router-dom";

import { IssueTimeline } from "@/features/dashboard/components/issue/issue-timeline";

export function IssueTimelineRoute() {
  const params = useParams();
  return <IssueTimeline issueNumber={Number(params.issueNumber)} />;
}
