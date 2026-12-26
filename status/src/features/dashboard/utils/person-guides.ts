import type { PersonTodoItem } from "@/features/dashboard/types/person-todo-item";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { type PersonGuide, type PersonGuideWithReason, findPersonGuide, findGuideWithReason } from "@/features/dashboard/utils/person";
import { mergeAllComments } from "@/features/dashboard/utils/work-rounds";
import type { PersonComments } from "@/types/person-comments";

const NEEDS_COMMENTS: readonly PersonCause[] = [PersonCause.HALTED, PersonCause.NOT_STARTED];

export function getCardsNeedingComments(cards: readonly IssueCard[]): IssueCard[] {
  return cards.filter((card: IssueCard): boolean => {
    const guide: PersonGuide | null = findPersonGuide(card.state);
    return guide !== null && NEEDS_COMMENTS.includes(guide.cause);
  });
}

function findCardGuide(card: IssueCard, comments: PersonComments | undefined): PersonGuideWithReason | null {
  if (comments !== undefined) {
    return findGuideWithReason(card.state, mergeAllComments(comments));
  }
  const guide: PersonGuide | null = findPersonGuide(card.state);
  return guide === null ? null : { guide: guide, reasonComment: null, reason: null };
}

export function makePersonGuides(cards: readonly IssueCard[], cardsToRead: readonly IssueCard[], comments: readonly (PersonComments | undefined)[]): Map<number, PersonGuideWithReason> {
  const commentsByIssue: Map<number, PersonComments | undefined> = new Map();
  for (const [index, card] of cardsToRead.entries()) {
    commentsByIssue.set(card.issue.number, comments[index]);
  }

  const guides: Map<number, PersonGuideWithReason> = new Map();
  for (const card of cards) {
    const guide: PersonGuideWithReason | null = findCardGuide(card, commentsByIssue.get(card.issue.number));
    if (guide !== null) {
      guides.set(card.issue.number, guide);
    }
  }
  return guides;
}

export function makePersonTodoItems(cards: readonly IssueCard[], persons: ReadonlyMap<number, PersonGuideWithReason>): PersonTodoItem[] {
  return cards.flatMap((card: IssueCard): PersonTodoItem[] => {
    const person: PersonGuideWithReason | null = persons.get(card.issue.number) ?? null;
    return person === null ? [] : [{ card: card, person: person }];
  });
}
