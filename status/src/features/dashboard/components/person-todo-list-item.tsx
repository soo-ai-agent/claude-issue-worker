import type { JSX } from "react";
import { Link } from "react-router-dom";

import { issuePath } from "@/config/paths";
import { PersonTodo } from "@/features/dashboard/components/person-todo";
import type { PersonTodoItem } from "@/features/dashboard/types/person-todo-item";

/** 목록 화면(홈, 사람 확인 필요)에서 사람이 할 일 한 건입니다. 이슈 화면의 카드에 어느 이슈인지만 더해요. */
export function PersonTodoListItem({ item }: { readonly item: PersonTodoItem }): JSX.Element {
  const issueNumber: number = item.card.issue.number;
  return (
    <PersonTodo guide={item.person.guide} issueNumber={issueNumber} hasPullRequest={item.card.pullRequest !== null} reason={item.person.reason}>
      <Link to={issuePath(issueNumber, "overview")}>#{issueNumber} <span className="data">{item.card.issue.title}</span></Link>
    </PersonTodo>
  );
}
