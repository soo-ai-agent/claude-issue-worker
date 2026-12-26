import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssueCommits } from "@/features/dashboard/components/issue/issue-commits";

export function IssueCommitsRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  // 주소에 커밋이 없으면(/commits) sha 는 null 이다
  return <IssueCommits issueNumber={Number(params.issueNumber)} sha={params.sha ?? null} />;
}
