import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssueTest } from "@/features/dashboard/components/issue/issue-test";

export function IssueTestRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  return <IssueTest issueNumber={Number(params.issueNumber)} />;
}
