import type { PersonGuide } from "@/features/dashboard/utils/person-guide-text";
import { type IssueCard, PersonCause } from "@/features/dashboard/types";
import { type PersonGuideWithReason, findGuideWithReason, findPersonGuide, isCauseInComments, makeGuideOnly } from "@/features/dashboard/utils/person";
import { getPersonTodoCandidates, makeStageSentence } from "@/features/dashboard/utils/stage";
import type { PersonComments } from "@/types/shared";

export function getCardsNeedingComments(cards: readonly IssueCard[]): IssueCard[] {
  return cards.filter((card: IssueCard): boolean => {
    const guide: PersonGuide | null = findPersonGuide(card.state);
    return guide !== null && isCauseInComments(guide.cause);
  });
}

export function makePersonGuides(cards: readonly IssueCard[], commentsByIssue: Map<number, PersonComments>): Map<number, PersonGuideWithReason> {
  const guides: Map<number, PersonGuideWithReason> = new Map<number, PersonGuideWithReason>();
  for (const card of cards) {
    const guide: PersonGuideWithReason | null = findCardGuide(card, commentsByIssue);
    if (guide !== null) {
      guides.set(card.issue.number, guide);
    }
  }
  return guides;
}

function findCardGuide(card: IssueCard, commentsByIssue: Map<number, PersonComments>): PersonGuideWithReason | null {
  const comments: PersonComments | undefined = commentsByIssue.get(card.issue.number);
  if (comments !== undefined) {
    return findGuideWithReason(card.state, comments);
  }
  const guide: PersonGuide | null = findPersonGuide(card.state);
  return guide === null ? null : makeGuideOnly(guide);
}

export function getCardSentence(card: IssueCard, personGuides: Map<number, PersonGuideWithReason>): string {
  const person: PersonGuideWithReason | undefined = personGuides.get(card.issue.number);
  return person === undefined ? makeStageSentence(card.state) : person.guide.whatHappened;
}

export interface PersonTodoItem {
  card: IssueCard;
  person: PersonGuideWithReason;
}

export function makePersonTodoItems(cards: readonly IssueCard[], persons: Map<number, PersonGuideWithReason>): PersonTodoItem[] {
  const items: PersonTodoItem[] = [];
  for (const card of getPersonTodoCandidates(cards)) {
    const person: PersonGuideWithReason | undefined = persons.get(card.issue.number);
    if (person !== undefined && person.guide.cause !== PersonCause.REPLIED) {
      items.push({ card, person });
    }
  }
  return items;
}
