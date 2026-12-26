import type { IssueRowAction } from "@/features/dashboard/types/issue-row-action";
import type { IssueRowView } from "@/features/dashboard/types/issue-row-view";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PERSON_ACTION_TEXT, type PersonAction, type PersonGuide, findPersonActionPath } from "@/features/dashboard/utils/person";
import { makeStageSentence } from "@/features/dashboard/utils/stage";

export function makeIssueRow(card: IssueCard, guide: PersonGuide | null): IssueRowView {
  return {
    card: card,
    sentence: findSentence(card, guide),
    firstAction: findFirstAction(guide, card.issue.number),
  };
}

function findSentence(card: IssueCard, guide: PersonGuide | null): string | null {
  if (card.state.stage === Stage.CLOSED) {
    return null;
  }
  return guide?.whatHappened ?? makeStageSentence(card.state);
}

function findFirstAction(guide: PersonGuide | null, issueNumber: number): IssueRowAction | null {
  const action: PersonAction | null = guide?.actions[0] ?? null;
  if (action === null) {
    return null;
  }
  const path: string | null = findPersonActionPath(action, issueNumber);
  return path === null ? null : { label: PERSON_ACTION_TEXT[action], path: path };
}
