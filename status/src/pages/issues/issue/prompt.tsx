import { useParams } from "react-router-dom";

import { IssuePrompt } from "@/features/dashboard/components/issue/issue-prompt";

export function IssuePromptRoute() {
  const params = useParams();
  return <IssuePrompt issueNumber={Number(params.issueNumber)} />;
}
