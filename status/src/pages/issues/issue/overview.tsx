import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssueOverview } from "@/features/dashboard/components/issue/issue-overview";

export function IssueOverviewRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  return <IssueOverview issueNumber={Number(params.issueNumber)} />;
}
