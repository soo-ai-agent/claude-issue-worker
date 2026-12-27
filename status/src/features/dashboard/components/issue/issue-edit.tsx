import { IssueEditForm } from "@/features/dashboard/components/issue/issue-edit-form";
import { useIssueEdit } from "@/features/dashboard/hooks/use-issue-edit";

export function IssueEdit({ issueNumber }: { issueNumber: number }) {
  const view = useIssueEdit(issueNumber);
  if (view.status === "pending") {
    return null;
  }
  // key 를 빼면 고치던 글이 옮겨 간 다른 이슈에 저장될 수 있다
  return <IssueEditForm key={view.issue.number} issue={view.issue} />;
}
