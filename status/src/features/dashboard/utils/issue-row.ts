import type { IssueRowAction } from "@/features/dashboard/types/issue-row-action";
import type { IssueRowView } from "@/features/dashboard/types/issue-row-view";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PERSON_ACTION_TEXT, type PersonAction, type PersonGuide, pathOfPersonAction } from "@/features/dashboard/utils/person";
import { stageSentence } from "@/features/dashboard/utils/stage";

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
