// 모든 화면을 감싸는 맨 바깥 틀. 메뉴에 보일 「사람이 할 일」의 수를 보드에서 세어 넘긴다
import { useQuery } from "@tanstack/react-query";

import { AppLayout } from "@/components/layouts/app-layout";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

export function AppShell() {
  const boardQuery = useQuery(boardOptions());
  const personGuides = usePersonGuides();

  // 토큰이 없거나 보드를 아직 읽지 못했으면 세지 않는다.
  // 새로 읽기에 실패했을 때는 홈과 「이슈」 탭처럼 마지막으로 읽은 보드로 세어, 세 곳의 수가 같게 한다
  let todoCount = 0;
  if (boardQuery.data !== undefined) {
    const cards = makeIssueCards(boardQuery.data);
    todoCount = makePersonTodoItems(cards, personGuides).length;
  }

  return <AppLayout todoCount={todoCount} />;
}
