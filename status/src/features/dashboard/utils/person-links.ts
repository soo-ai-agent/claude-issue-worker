import { issuePath } from "@/config/paths";
import type { PersonLink } from "@/features/dashboard/types/person-link";
import { PERSON_ACTION_TEXT, PersonAction, pathOfPersonAction } from "@/features/dashboard/utils/person";
import type { Comment } from "@/types/github/comment";

/**
 * 사람이 할 일을 하러 가는 링크를 순서대로 만듭니다. 가는 곳 없이 그 자리에서 하는 동작은 뺍니다.
 *
 * @param why - 엔진이 남긴 멈춘 이유 원문. 목록 화면은 넘기지 않아요(undefined). 이슈 화면에서는 원문을 그 자리에 보여 주므로 「이유 보기」를 빼고,
 *   엔진이 이유를 남기지 않았으면(null) 역할마다 마지막에 한 일을 보여 주는 탭으로 보내요.
 */
export function personLinksOf(actions: readonly PersonAction[], issueNumber: number, why: Comment | null | undefined): PersonLink[] {
  return actions.flatMap((action: PersonAction): PersonLink[] => {
    const path: string | null = pathOfPersonAction(action, issueNumber);
    if (path === null) {
      return [];
    }
    if (action !== PersonAction.REASON || why === undefined) {
      return [{ label: PERSON_ACTION_TEXT[action], path: path, state: action === PersonAction.COMMENT ? { toComment: true } : null }];
    }
    return why === null ? [{ label: "역할별 기록 보기", path: issuePath(issueNumber, "relay"), state: null }] : [];
  });
}
