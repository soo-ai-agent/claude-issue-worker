import { getIssuePath } from "@/config/paths";
import {
  PERSON_ACTION_TEXT,
  PersonAction,
  findPersonActionPath,
} from "@/features/dashboard/utils/person";
import type { Comment } from "@/types/github";
import type { ToCommentState } from "@/features/dashboard/types";

export interface PersonLink {
  label: string;
  path: string;
  state: ToCommentState | null;
}

function makeReasonLinks(
  path: string,
  issueNumber: number,
  reasonComment: Comment | null | undefined,
): PersonLink[] {
  const isListScreen = reasonComment === undefined;
  if (isListScreen) {
    return [{ label: PERSON_ACTION_TEXT[PersonAction.REASON], path, state: null }];
  }
  const hasNoReason = reasonComment === null;
  if (hasNoReason) {
    return [{ label: "역할별 기록 보기", path: getIssuePath(issueNumber, "relay"), state: null }];
  }
  return [];
}

export function makePersonLinks(
  actions: PersonAction[],
  issueNumber: number,
  reasonComment: Comment | null | undefined,
): PersonLink[] {
  return actions.flatMap((action): PersonLink[] => {
    const path = findPersonActionPath(action, issueNumber);
    if (path === null) {
      return [];
    }
    if (action === PersonAction.REASON) {
      return makeReasonLinks(path, issueNumber, reasonComment);
    }
    return [
      {
        label: PERSON_ACTION_TEXT[action],
        path,
        state: action === PersonAction.COMMENT ? { toComment: true } : null,
      },
    ];
  });
}
