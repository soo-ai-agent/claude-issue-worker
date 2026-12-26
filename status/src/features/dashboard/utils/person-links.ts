import { getIssuePath } from "@/config/paths";
import type { PersonLink } from "@/features/dashboard/types/person-link";
import { PERSON_ACTION_TEXT, PersonAction, findPersonActionPath } from "@/features/dashboard/utils/person";
import type { Comment } from "@/types/github/comment";

function makeReasonLinks(path: string, issueNumber: number, reasonComment: Comment | null | undefined): PersonLink[] {
  const isListScreen: boolean = reasonComment === undefined;
  if (isListScreen) {
    return [{ label: PERSON_ACTION_TEXT[PersonAction.REASON], path: path, state: null }];
  }
  const hasNoReason: boolean = reasonComment === null;
  if (hasNoReason) {
    return [{ label: "역할별 기록 보기", path: getIssuePath(issueNumber, "relay"), state: null }];
  }
  return [];
}

export function makePersonLinks(actions: readonly PersonAction[], issueNumber: number, reasonComment: Comment | null | undefined): PersonLink[] {
  return actions.flatMap((action: PersonAction): PersonLink[] => {
    const path: string | null = findPersonActionPath(action, issueNumber);
    if (path === null) {
      return [];
    }
    if (action === PersonAction.REASON) {
      return makeReasonLinks(path, issueNumber, reasonComment);
    }
    return [{ label: PERSON_ACTION_TEXT[action], path: path, state: action === PersonAction.COMMENT ? { toComment: true } : null }];
  });
}
