import type { JSX } from "react";
import { Link } from "react-router";

import { StatusBadge } from "@/components/ui/status-badge";
import { getIssuePath } from "@/config/paths";
import { PersonTodo } from "@/features/dashboard/components/person-todo";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import type { PersonGuide } from "@/features/dashboard/utils/person-guide-text";
import type { PersonTodoItem } from "@/features/dashboard/utils/person-guides";
import type { Issue } from "@/types/github/issue";
import { StatusTone } from "@/types/status-tone";
import baseStyles from "@/components/ui/base.module.css";

export function PersonTodoListItem({ item }: { item: PersonTodoItem }): JSX.Element {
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

export function PersonIssueHead({ issue, guide }: { issue: Issue; guide: PersonGuide }): JSX.Element {
  const badge = getBadge(guide.cause);
  return (
    <>
      <StatusBadge tone={badge.tone} label={badge.label} />
      <Link to={getIssuePath(issue.number, "overview")}>
        #{issue.number} <span className={baseStyles.data}>{issue.title}</span>
      </Link>
    </>
  );
}

function getBadge(cause: PersonCause): { tone: StatusTone; label: string } {
  if (cause === PersonCause.MERGE) {
    return { tone: StatusTone.WAITING, label: "병합 대기" };
  }
  return { tone: StatusTone.FAILED, label: "사람 확인" };
}
