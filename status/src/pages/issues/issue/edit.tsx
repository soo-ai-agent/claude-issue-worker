import { useParams } from "react-router-dom";

import { IssueEdit } from "@/features/dashboard/components/issue/issue-edit";

export function IssueEditRoute() {
  const params = useParams();
  return <IssueEdit issueNumber={Number(params.issueNumber)} />;
}
