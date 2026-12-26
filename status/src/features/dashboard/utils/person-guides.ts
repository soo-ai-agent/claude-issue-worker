import type { PersonTodoItem } from "@/features/dashboard/types/person-todo-item";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { type PersonGuide, type PersonGuideOfDetail, personGuide, personGuideOfDetail } from "@/features/dashboard/utils/person";
import { commentsOfIssueAndPullRequest } from "@/features/dashboard/utils/work-rounds";
import type { PersonComments } from "@/types/person-comments";

const NEEDS_COMMENTS: readonly PersonCause[] = [PersonCause.HALTED, PersonCause.NOT_STARTED];

export function cardsNeedingComments(cards: readonly IssueCard[]): IssueCard[] {
  return cards.filter((card: IssueCard): boolean => {
    const guide: PersonGuide | null = personGuide(card.state);
    return guide !== null && NEEDS_COMMENTS.includes(guide.cause);
  });
}

export function personGuidesOf(cards: readonly IssueCard[], unknown: readonly IssueCard[], comments: readonly (PersonComments | undefined)[]): Map<number, PersonGuideOfDetail> {
  const guides: Map<number, PersonGuideOfDetail> = new Map();
  for (const card of cards) {
    const guide: PersonGuide | null = personGuide(card.state);
    if (guide !== null) {
      guides.set(card.issue.number, { guide: guide, why: null, reason: null });
    }
  }
  unknown.forEach((card: IssueCard, index: number): void => {
    const read: PersonComments | undefined = comments[index];
    const narrowed: PersonGuideOfDetail | null = read === undefined ? null : personGuideOfDetail(card.state, commentsOfIssueAndPullRequest(read));
    if (narrowed !== null) {
      guides.set(card.issue.number, narrowed);
    }
  });
  return guides;
}

export function personTodoItems(cards: readonly IssueCard[], persons: ReadonlyMap<number, PersonGuideOfDetail>): PersonTodoItem[] {
  return cards.flatMap((card: IssueCard): PersonTodoItem[] => {
    const person: PersonGuideOfDetail | null = persons.get(card.issue.number) ?? null;
    return person === null ? [] : [{ card: card, person: person }];
  });
}
