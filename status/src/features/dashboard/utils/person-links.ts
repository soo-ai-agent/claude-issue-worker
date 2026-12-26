import { issuePath } from "@/config/paths";
import type { PersonLink } from "@/features/dashboard/types/person-link";
import { PERSON_ACTION_TEXT, PersonAction, pathOfPersonAction } from "@/features/dashboard/utils/person";
import type { Comment } from "@/types/github/comment";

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
