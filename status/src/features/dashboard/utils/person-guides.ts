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

export function makePersonGuides(cards: readonly IssueCard[], cardsToRead: readonly IssueCard[], comments: readonly (PersonComments | undefined)[]): Map<number, PersonGuideWithReason> {
  const guides: Map<number, PersonGuideWithReason> = new Map();
  for (const card of cards) {
    const guide: PersonGuide | null = findPersonGuide(card.state);
    if (guide !== null) {
      guides.set(card.issue.number, { guide: guide, reasonComment: null, reason: null });
    }
  }
  cardsToRead.forEach((card: IssueCard, index: number): void => {
    const personComments: PersonComments | undefined = comments[index];
    const narrowed: PersonGuideWithReason | null = personComments === undefined ? null : findGuideWithReason(card.state, mergeAllComments(personComments));
    if (narrowed !== null) {
      guides.set(card.issue.number, narrowed);
    }
  });
  return guides;
}

export function makePersonTodoItems(cards: readonly IssueCard[], persons: ReadonlyMap<number, PersonGuideWithReason>): PersonTodoItem[] {
  return cards.flatMap((card: IssueCard): PersonTodoItem[] => {
    const person: PersonGuideWithReason | null = persons.get(card.issue.number) ?? null;
    return person === null ? [] : [{ card: card, person: person }];
  });
}
