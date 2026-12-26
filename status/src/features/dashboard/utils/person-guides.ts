import type { PersonTodoItem } from "@/features/dashboard/types/person-todo-item";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { type PersonGuide, type PersonGuideOfDetail, personGuide, personGuideOfDetail } from "@/features/dashboard/utils/person";
import { commentsOfIssueAndPullRequest } from "@/features/dashboard/utils/work-rounds";
import type { PersonComments } from "@/types/person-comments";

// 라벨만으로는 까닭을 모르는 경우. 이 이슈들만 코멘트를 읽는다
const NEEDS_COMMENTS: readonly PersonCause[] = [PersonCause.HALTED, PersonCause.NOT_STARTED];

/** 사람이 할 일이 있지만 라벨만으로는 까닭을 모르는 카드입니다. 이 카드들만 코멘트를 읽어요. */
export function cardsNeedingComments(cards: readonly IssueCard[]): IssueCard[] {
  return cards.filter((card: IssueCard): boolean => {
    const guide: PersonGuide | null = personGuide(card.state);
    return guide !== null && NEEDS_COMMENTS.includes(guide.cause);
  });
}

/**
 * 사람이 할 일이 있는 이슈마다 무슨 일 / 왜 / 할 일을 만듭니다.
 *
 * @param cards - 보드의 카드.
 * @param unknown - 코멘트를 읽어야 까닭을 아는 카드(cardsNeedingComments).
 * @param comments - unknown 과 같은 순서의 코멘트. 아직 읽지 못한 자리는 undefined 이고, 그 이슈는 라벨만 본 안내로 둬요.
 * @returns 이슈 번호로 찾는 안내. 사람이 할 일이 없는 이슈는 들어 있지 않아요.
 */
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

/** 카드마다 사람이 할 일의 안내를 짝짓습니다. 안내가 없는 카드는 뺍니다. */
export function personTodoItems(cards: readonly IssueCard[], persons: ReadonlyMap<number, PersonGuideOfDetail>): PersonTodoItem[] {
  return cards.flatMap((card: IssueCard): PersonTodoItem[] => {
    const person: PersonGuideOfDetail | null = persons.get(card.issue.number) ?? null;
    return person === null ? [] : [{ card: card, person: person }];
  });
}
