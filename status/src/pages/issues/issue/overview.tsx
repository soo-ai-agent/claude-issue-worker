import { useParams } from "react-router-dom";

import { IssueOverview } from "@/features/dashboard/components/issue/issue-overview";

export function IssueOverviewRoute() {
  const params = useParams();
  return <IssueOverview issueNumber={Number(params.issueNumber)} />;
}
