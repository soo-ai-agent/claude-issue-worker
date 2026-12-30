import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { getIssuePath } from "@/config/paths";
import { PersonTodo } from "@/features/dashboard/components/person-todo";
import { PersonCause } from "@/features/dashboard/types";
import type { PersonGuide } from "@/features/dashboard/utils/person-guide-text";
import type { PersonTodoItem } from "@/features/dashboard/utils/person-guides";
import type { Issue } from "@/types/github";
import { StatusTone } from "@/types/shared";

export function PersonTodoListItem({ item }: { item: PersonTodoItem }) {
  return (
    <PersonTodo
      guide={item.person.guide}
      issueNumber={item.card.issue.number}
      reason={item.person.reason}
      reasonComment={null}
      isOnOverview={false}
      head={<PersonIssueHead issue={item.card.issue} guide={item.person.guide} />}
      openPullRequestNumber={item.card.pullRequest?.number ?? null}
    />
  );
}

export function PersonIssueHead({ issue, guide }: { issue: Issue; guide: PersonGuide }) {
  const badge = getBadge(guide.cause);
  return (
    <>
      <StatusBadge tone={badge.tone} label={badge.label} />
      <Link to={getIssuePath(issue.number, "overview")}>
        #{issue.number} <span className="data">{issue.title}</span>
      </Link>
    </>
  );
}

function getBadge(cause: PersonCause): { tone: StatusTone; label: string } {
  if (cause === PersonCause.MERGE) {
    return { tone: StatusTone.WAITING, label: "병합 대기" };
  }
  if (cause === PersonCause.REPLIED) {
    return { tone: StatusTone.WAITING, label: "기다림" };
  }
  return { tone: StatusTone.FAILED, label: "사람 확인" };
}
