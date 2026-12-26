import type { PersonAnswer } from "@/features/dashboard/types/person-answer";
import type { PersonLink } from "@/features/dashboard/types/person-link";
import { PERSON_ACTION_NOTE, PersonAction, pathOfPersonAction } from "@/features/dashboard/utils/person-action";

/**
 * 고를 수 있는 답을 버튼 모양의 링크로 바꿉니다. 첫 답이 추천하는 답이에요.
 *
 * @param answers - 까닭마다 정한 답.
 * @param issueNumber - 이슈 번호.
 * @param hasPullRequest - 열린 PR 이 있는지. 없으면 다시 돌릴 테스트와 리뷰가 없어 그 답을 빼요.
 */
export function personLinksOf(answers: readonly PersonAnswer[], issueNumber: number, hasPullRequest: boolean): PersonLink[] {
  return answers
    .filter((answer: PersonAnswer): boolean => hasPullRequest || answer.action !== PersonAction.RERUN)
    .map((answer: PersonAnswer): PersonLink => ({
      when: answer.when,
      label: answer.does,
      note: answer.note ?? PERSON_ACTION_NOTE[answer.action],
      path: pathOfPersonAction(answer.action, issueNumber),
      state: answer.action === PersonAction.COMMENT ? { toComment: true } : null,
      isRerun: answer.action === PersonAction.RERUN,
    }));
}
