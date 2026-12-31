import { type IssueCard, PersonCause } from "@/features/dashboard/types";
import { findGuideWithReason, findPersonGuide, isCauseInComments, makeGuideOnly } from "@/features/dashboard/utils/person";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { getPersonTodoCandidates, makeStageSentence } from "@/features/dashboard/utils/stage";
import type { PersonComments } from "@/types/shared";

export function getCardsNeedingComments(cards: IssueCard[]): IssueCard[] {
  return cards.filter((card) => {
    const guide = findPersonGuide(card.state);
    return guide !== null && isCauseInComments(guide.cause);
  });
}

export function makePersonGuides(cards: IssueCard[], commentsByIssue: Map<number, PersonComments>): Map<number, PersonGuideWithReason> {
  const guides = new Map<number, PersonGuideWithReason>();
  for (const card of cards) {
    const guide = findCardGuide(card, commentsByIssue.get(card.issue.number));
    if (guide !== null) {
      guides.set(card.issue.number, guide);
    }
  }
  return guides;
}

function findCardGuide(card: IssueCard, comments: PersonComments | undefined): PersonGuideWithReason | null {
  if (comments !== undefined) {
    return findGuideWithReason(card.state, comments);
  }
  const guide = findPersonGuide(card.state);
  return guide === null ? null : makeGuideOnly(guide);
}

export function getCardSentence(card: IssueCard, personGuides: Map<number, PersonGuideWithReason>): string {
  const guide = personGuides.get(card.issue.number)?.guide;
  return guide?.whatHappened ?? makeStageSentence(card.state);
}

export interface PersonTodoItem {
  card: IssueCard;
  person: PersonGuideWithReason;
}

export function makePersonTodoItems(cards: IssueCard[], persons: Map<number, PersonGuideWithReason>): PersonTodoItem[] {
  const items: PersonTodoItem[] = [];
  for (const card of getPersonTodoCandidates(cards)) {
    const person = persons.get(card.issue.number);
    if (person !== undefined && person.guide.cause !== PersonCause.REPLIED) {
      items.push({ card, person });
    }
  }
  return items;
}
