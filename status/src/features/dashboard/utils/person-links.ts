import { getIssuePath } from "@/config/paths";
import { PERSON_ACTION_TEXT, findPersonActionPath } from "@/features/dashboard/utils/person";
import { PersonAction, type PersonGuide } from "@/features/dashboard/utils/person-guide-text";
import type { Comment } from "@/types/github";

interface ToCommentState {
  toComment: true;
}

export interface PersonLink {
  label: string;
  path: string;
  state: ToCommentState | null;
}

export function makePersonLinks(actions: PersonAction[], issueNumber: number): PersonLink[] {
  const links = actions.map((action) => findPersonLink(action, issueNumber));
  return links.filter((link) => link !== null);
}

export function makeIssuePersonLinks(
  actions: PersonAction[],
  issueNumber: number,
  reasonComment: Comment | null,
): PersonLink[] {
  const otherActions = actions.filter((action) => action !== PersonAction.REASON);
  const links = makePersonLinks(otherActions, issueNumber);
  if (!actions.includes(PersonAction.REASON) || reasonComment !== null) {
    return links;
  }
  const relayPath = getIssuePath(issueNumber, "relay");
  return [{ label: "역할별 기록 보기", path: relayPath, state: null }, ...links];
}

export function findFirstPersonLink(guide: PersonGuide, issueNumber: number): PersonLink | null {
  if (guide.actions.length === 0) {
    return null;
  }
  const link = findPersonLink(guide.actions[0], issueNumber);
  if (link !== null) {
    return link;
  }
  return { label: "할 일 보기", path: getIssuePath(issueNumber, "overview"), state: null };
}

function findPersonLink(action: PersonAction, issueNumber: number): PersonLink | null {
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
