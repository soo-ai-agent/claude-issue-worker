import type { IssueRowAction } from "@/features/dashboard/types/issue-row-action";
import type { IssueRowView } from "@/features/dashboard/types/issue-row-view";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PERSON_ACTION_TEXT, type PersonAction, type PersonGuide, findPersonActionPath } from "@/features/dashboard/utils/person";
import { makeStageSentence } from "@/features/dashboard/utils/stage";

export function makeIssueRow(card: IssueCard, guide: PersonGuide | null): IssueRowView {
  return {
    card: card,
    sentence: card.state.stage === Stage.CLOSED ? null : guide?.whatHappened ?? makeStageSentence(card.state),
    firstAction: guide === null ? null : findFirstAction(guide, card.issue.number),
  };
}

function findFirstAction(guide: PersonGuide, issueNumber: number): IssueRowAction | null {
  const action: PersonAction | null = guide.actions[0] ?? null;
  const path: string | null = action === null ? null : findPersonActionPath(action, issueNumber);
  return action === null || path === null ? null : { label: PERSON_ACTION_TEXT[action], path: path };
}
