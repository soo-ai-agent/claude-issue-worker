import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssueCommits } from "@/features/dashboard/components/issue/issue-commits";

export function IssueCommitsRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  return <IssueCommits issueNumber={Number(params.issueNumber)} sha={params.sha ?? null} />;
}
