import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssuePrompt } from "@/features/dashboard/components/issue/issue-prompt";

export function IssuePromptRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  return <IssuePrompt issueNumber={Number(params.issueNumber)} />;
}
