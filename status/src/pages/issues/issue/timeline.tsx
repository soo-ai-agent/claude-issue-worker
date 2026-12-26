import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssueTimeline } from "@/features/dashboard/components/issue/issue-timeline";

export function IssueTimelineRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  return <IssueTimeline issueNumber={Number(params.issueNumber)} />;
}
