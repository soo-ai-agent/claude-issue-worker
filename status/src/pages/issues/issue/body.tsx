import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssueBody } from "@/features/dashboard/components/issue/issue-body";

export function IssueBodyRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  return <IssueBody issueNumber={Number(params.issueNumber)} />;
}
