import type { JSX } from "react";

import { PersonIssueHead } from "@/features/dashboard/components/person-issue-head";
import { PersonTodo } from "@/features/dashboard/components/person-todo";
import type { PersonTodoItem } from "@/features/dashboard/types/person-todo-item";

export function PersonTodoListItem({ item }: { readonly item: PersonTodoItem }): JSX.Element {
  return (
    <PersonTodo
      guide={item.person.guide}
      issueNumber={item.card.issue.number}
      reason={item.person.reason}
      head={<PersonIssueHead issue={item.card.issue} guide={item.person.guide} />}
    />
  );
}
