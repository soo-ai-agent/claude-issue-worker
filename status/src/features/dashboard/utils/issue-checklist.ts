import { ChecklistSource } from "@/features/dashboard/types/checklist-source";
import type { IssueChecklist } from "@/features/dashboard/types/issue-checklist";
import { readChecklist } from "@/features/dashboard/utils/checklist";
import type { IssueDetail } from "@/types/issue-detail";
import { isPersonComment } from "@/utils/comment-kind";

export function getIssueChecklist(detail: IssueDetail): IssueChecklist {
  const fromBody: string[] = readChecklist(detail.issue.body ?? "");
  if (fromBody.length > 0) {
    return { source: ChecklistSource.BODY, items: fromBody };
  }
  for (const comment of detail.comments.toReversed()) {
    const fromComment: string[] = isPersonComment(comment) ? readChecklist(comment.body) : [];
    if (fromComment.length > 0) {
      return { source: ChecklistSource.COMMENT, items: fromComment };
    }
  }
  return { source: ChecklistSource.NONE, items: [] };
}
