// 사람이 할 일 목록의 한 줄. 어느 이슈인지와 할 일을 함께 보여 준다
import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { getIssuePath } from "@/config/paths";
import { PersonTodo } from "@/features/dashboard/components/person-todo";
import { PersonCause, type PersonTodoItem } from "@/features/dashboard/types";
import type { PersonGuide } from "@/features/dashboard/utils/person";
import type { Issue } from "@/types/github";
import { StatusTone } from "@/types/shared";

export function PersonTodoListItem({ item }: { item: PersonTodoItem }) {
  return (
    <PersonTodo
      guide={item.person.guide}
      issueNumber={item.card.issue.number}
      reason={item.person.reason}
      head={<PersonIssueHead issue={item.card.issue} guide={item.person.guide} />}
      // 목록의 PR 은 열린 것만 읽어 온 것이다
      openPullRequestNumber={item.card.pullRequest?.number ?? null}
    />
  );
}

// 종류 배지와 이슈 링크. 홈의 줄인 할 일도 같은 머리를 쓴다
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
  // 답을 남긴 뒤에는 「할 일은 없어요」라고 알리므로 「사람 확인」이라 적지 않는다
  if (cause === PersonCause.REPLIED) {
    return { tone: StatusTone.WAITING, label: "기다림" };
  }
  return { tone: StatusTone.FAILED, label: "사람 확인" };
}
