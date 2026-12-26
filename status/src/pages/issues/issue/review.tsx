import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssueReview } from "@/features/dashboard/components/issue/issue-review";

export function IssueReviewRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  return <IssueReview issueNumber={Number(params.issueNumber)} />;
}
