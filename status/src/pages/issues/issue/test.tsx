import { useParams } from "react-router-dom";

import { IssueTest } from "@/features/dashboard/components/issue/issue-test";

export function IssueTestRoute() {
  const params = useParams();
  return <IssueTest issueNumber={Number(params.issueNumber)} />;
}
