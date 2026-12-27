import { readChecklist } from "@/features/dashboard/utils/checklist";
import { isPersonComment } from "@/utils/comment-kind";
import { ChecklistSource, type IssueChecklist } from "@/features/dashboard/types";
import type { IssueDetail } from "@/types/shared";

export function getIssueChecklist(detail: IssueDetail): IssueChecklist {
  const fromBody = readChecklist(detail.issue.body ?? "");
  if (fromBody.length > 0) {
    return { source: ChecklistSource.BODY, items: fromBody };
  }
  for (const comment of detail.comments.filter(isPersonComment).toReversed()) {
    const fromComment = readChecklist(comment.body);
    if (fromComment.length > 0) {
      return { source: ChecklistSource.COMMENT, items: fromComment };
    }
  }
  return { source: ChecklistSource.NONE, items: [] };
}
