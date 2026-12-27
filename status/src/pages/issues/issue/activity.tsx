import { useParams } from "react-router-dom";

import { IssueActivity } from "@/features/dashboard/components/issue/issue-activity";

export function IssueActivityRoute() {
  const params = useParams();
  return <IssueActivity issueNumber={Number(params.issueNumber)} />;
}
