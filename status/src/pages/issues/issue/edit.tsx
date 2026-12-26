import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssueEdit } from "@/features/dashboard/components/issue/issue-edit";

export function IssueEditRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  return <IssueEdit issueNumber={Number(params.issueNumber)} />;
}
