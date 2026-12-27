import { useParams } from "react-router-dom";

import { IssueReview } from "@/features/dashboard/components/issue/issue-review";

export function IssueReviewRoute() {
  const params = useParams();
  return <IssueReview issueNumber={Number(params.issueNumber)} />;
}
