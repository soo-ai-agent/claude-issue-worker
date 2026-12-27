import { useParams } from "react-router-dom";

import { IssueWork } from "@/features/dashboard/components/issue/issue-work";

export function IssueWorkRoute() {
  const params = useParams();
  return <IssueWork issueNumber={Number(params.issueNumber)} />;
}
