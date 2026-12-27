import { useParams } from "react-router-dom";

import { IssueCommits } from "@/features/dashboard/components/issue/issue-commits";

export function IssueCommitsRoute() {
  const params = useParams();
  return <IssueCommits issueNumber={Number(params.issueNumber)} sha={params.sha ?? null} />;
}
