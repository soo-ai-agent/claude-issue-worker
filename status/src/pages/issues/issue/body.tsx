import { useParams } from "react-router-dom";

import { IssueBody } from "@/features/dashboard/components/issue/issue-body";

export function IssueBodyRoute() {
  const params = useParams();
  return <IssueBody issueNumber={Number(params.issueNumber)} />;
}
