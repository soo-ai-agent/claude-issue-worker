import type { JSX } from "react";

import { PersonIssueHead } from "@/features/dashboard/components/person-issue-head";
import { PersonTodo } from "@/features/dashboard/components/person-todo";
import type { PersonTodoItem } from "@/features/dashboard/types/person-todo-item";

/** 목록 화면(홈, 사람 확인 필요)에서 사람이 할 일 한 건입니다. 무슨 일 / 왜 / 할 일 / 버튼은 이슈 화면과 같은 표(person.ts)에서 와요. */
export function PersonTodoListItem({ item }: { readonly item: PersonTodoItem }): JSX.Element {
  return <PersonTodo guide={item.person.guide} issueNumber={item.card.issue.number} reason={item.person.reason} head={<PersonIssueHead issue={item.card.issue} guide={item.person.guide} />} />;
}
