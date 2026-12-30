import { getIssuePath } from "@/config/paths";
import {
  PERSON_ACTION_TEXT,
  PersonAction,
  type PersonGuide,
  findPersonActionPath,
} from "@/features/dashboard/utils/person";
import type { Comment } from "@/types/github";

interface ToCommentState {
  toComment: true;
}

export interface PersonLink {
  label: string;
  path: string;
  state: ToCommentState | null;
}

// reasonComment: 목록 화면은 undefined, 이슈 화면은 이유가 적힌 코멘트이거나 없으면 null 이다.
export function makePersonLinks(
  actions: PersonAction[],
  issueNumber: number,
  reasonComment: Comment | null | undefined,
): PersonLink[] {
  const links: PersonLink[] = [];
  for (const action of actions) {
    const link = findPersonLink(action, issueNumber, reasonComment);
    if (link !== null) {
      links.push(link);
    }
  }
  return links;
}

export function findFirstPersonLink(guide: PersonGuide, issueNumber: number): PersonLink | null {
  if (guide.actions.length === 0) {
    return null;
  }
  const link = findPersonLink(guide.actions[0], issueNumber, undefined);
  if (link !== null) {
    return link;
  }
  return { label: "할 일 보기", path: getIssuePath(issueNumber, "overview"), state: null };
}

function findPersonLink(
  action: PersonAction,
  issueNumber: number,
  reasonComment: Comment | null | undefined,
): PersonLink | null {
  const isIssueScreen = reasonComment !== undefined;
  if (action === PersonAction.REASON && isIssueScreen) {
    if (reasonComment !== null) {
      return null;
    }
    return { label: "역할별 기록 보기", path: getIssuePath(issueNumber, "relay"), state: null };
  }

  const path = findPersonActionPath(action, issueNumber);
  if (path === null) {
    return null;
  }
  return {
    label: PERSON_ACTION_TEXT[action],
    path,
    state: action === PersonAction.COMMENT ? { toComment: true } : null,
  };
}
