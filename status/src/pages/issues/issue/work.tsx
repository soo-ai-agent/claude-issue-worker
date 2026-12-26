import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssueWork } from "@/features/dashboard/components/issue/issue-work";

export function IssueWorkRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  return <IssueWork issueNumber={Number(params.issueNumber)} />;
}
