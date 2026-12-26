import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssueActivity } from "@/features/dashboard/components/issue/issue-activity";

export function IssueActivityRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  return <IssueActivity issueNumber={Number(params.issueNumber)} />;
}
