// 이슈 카드마다 사람에게 보여 줄 안내를 모은다. 홈과 이슈 목록이 함께 쓴다.
import type { IssueCard, PersonTodoItem } from "@/features/dashboard/types";
import {
  type PersonGuideWithReason,
  findGuideWithReason,
  findPersonGuide,
  isCauseInComments,
} from "@/features/dashboard/utils/person";
import { mergeAllComments } from "@/features/dashboard/utils/work-rounds";
import type { PersonComments } from "@/types/shared";

// 까닭을 알려면 코멘트를 받아 와야 하는 카드
export function getCardsNeedingComments(cards: IssueCard[]): IssueCard[] {
  return cards.filter((card) => {
    const guide = findPersonGuide(card.state);
    return guide !== null && isCauseInComments(guide.cause);
  });
}

// 이슈 번호로 안내를 찾는 표. comments[0] 은 cardsToRead[0] 의 코멘트이고, 아직 못 받았으면 undefined 다.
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

// 코멘트를 아직 못 받았으면 라벨만 보고 고른 안내를 먼저 보여 준다.
function findCardGuide(
  card: IssueCard,
  comments: PersonComments | undefined,
): PersonGuideWithReason | null {
  if (comments !== undefined) {
    return findGuideWithReason(card.state, mergeAllComments(comments));
  }
  const guide = findPersonGuide(card.state);
  return guide === null ? null : { guide, reasonComment: null, reason: null };
}

export function makePersonTodoItems(
  cards: IssueCard[],
  persons: Map<number, PersonGuideWithReason>,
): PersonTodoItem[] {
  const items: PersonTodoItem[] = [];
  for (const card of cards) {
    const person = persons.get(card.issue.number);
    if (person !== undefined) {
      items.push({ card, person });
    }
  }
  return items;
}
