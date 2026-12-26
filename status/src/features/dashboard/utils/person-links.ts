import { getIssuePath } from "@/config/paths";
import type { PersonLink } from "@/features/dashboard/types/person-link";
import { PERSON_ACTION_TEXT, PersonAction, findPersonActionPath } from "@/features/dashboard/utils/person";
import type { Comment } from "@/types/github/comment";

export function makePersonLinks(actions: readonly PersonAction[], issueNumber: number, reasonComment: Comment | null | undefined): PersonLink[] {
  return actions.flatMap((action: PersonAction): PersonLink[] => {
    const path: string | null = findPersonActionPath(action, issueNumber);
    if (path === null) {
      return [];
    }
    if (action !== PersonAction.REASON || reasonComment === undefined) {
      return [{ label: PERSON_ACTION_TEXT[action], path: path, state: action === PersonAction.COMMENT ? { toComment: true } : null }];
    }
    return reasonComment === null ? [{ label: "역할별 기록 보기", path: getIssuePath(issueNumber, "relay"), state: null }] : [];
  });
}
