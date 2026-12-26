import type { IssueRowAction } from "@/features/dashboard/types/issue-row-action";
import type { IssueRowView } from "@/features/dashboard/types/issue-row-view";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PERSON_ACTION_TEXT, type PersonAction, type PersonGuide, pathOfPersonAction } from "@/features/dashboard/utils/person";
import { stageSentence } from "@/features/dashboard/utils/stage";

/** 이슈 목록의 한 줄을 만듭니다. 사람이 할 일이 있는 줄은 홈의 「내가 할 일」과 같은 문장을 쓰고, 먼저 할 일로 가는 길을 맨 앞에 둬요. */
export function issueRowOf(card: IssueCard, guide: PersonGuide | null): IssueRowView {
  return {
    card: card,
    sentence: card.state.stage === Stage.CLOSED ? null : guide?.what ?? stageSentence(card.state),
    firstAction: guide === null ? null : firstActionOf(guide, card.issue.number),
  };
}

function firstActionOf(guide: PersonGuide, issueNumber: number): IssueRowAction | null {
  const action: PersonAction | null = guide.actions[0] ?? null;
  const path: string | null = action === null ? null : pathOfPersonAction(action, issueNumber);
  return action === null || path === null ? null : { label: PERSON_ACTION_TEXT[action], path: path };
}
