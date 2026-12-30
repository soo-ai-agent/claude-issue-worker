import { type IssueCard, PersonCause, type PersonTodoItem } from "@/features/dashboard/types";
import {
  type PersonGuideWithReason,
  findGuideWithReason,
  findPersonGuide,
  isCauseInComments,
} from "@/features/dashboard/utils/person";
import { getCardsNeedingPerson } from "@/features/dashboard/utils/stage";
import type { PersonComments } from "@/types/shared";

export function getCardsNeedingComments(cards: IssueCard[]): IssueCard[] {
  return cards.filter((card) => {
    const guide = findPersonGuide(card.state);
    return guide !== null && isCauseInComments(guide.cause);
  });
}

// comments 는 cardsToRead 와 같은 차례이고, 아직 못 받은 것은 undefined 다
export function makePersonGuides(
  cards: IssueCard[],
  cardsToRead: IssueCard[],
  comments: (PersonComments | undefined)[],
): Map<number, PersonGuideWithReason> {
  const commentsByIssue = new Map<number, PersonComments | undefined>();
  for (const [index, card] of cardsToRead.entries()) {
    commentsByIssue.set(card.issue.number, comments[index]);
  }

  const guides = new Map<number, PersonGuideWithReason>();
  for (const card of cards) {
    const guide = findCardGuide(card, commentsByIssue.get(card.issue.number));
    if (guide !== null) {
      guides.set(card.issue.number, guide);
    }
  }
  return guides;
}

function findCardGuide(
  card: IssueCard,
  comments: PersonComments | undefined,
): PersonGuideWithReason | null {
  if (comments !== undefined) {
    return findGuideWithReason(card.state, comments);
  }
  const guide = findPersonGuide(card.state);
  return guide === null ? null : { guide, reasonComment: null, reason: null };
}

export function makePersonTodoItems(
  cards: IssueCard[],
  persons: Map<number, PersonGuideWithReason>,
): PersonTodoItem[] {
  const items: PersonTodoItem[] = [];
  for (const card of getCardsNeedingPerson(cards)) {
    const person = persons.get(card.issue.number);
    if (person !== undefined && person.guide.cause !== PersonCause.REPLIED) {
      items.push({ card, person });
    }
  }
  return items;
}
