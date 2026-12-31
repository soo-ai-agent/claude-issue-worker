import { getIssuePath } from "@/config/paths";
import { PERSON_ACTION_TEXT, findPersonActionPath } from "@/features/dashboard/utils/person";
import { PersonAction, type PersonGuide } from "@/features/dashboard/utils/person-guide-text";
import type { Comment } from "@/types/github/comment";

interface ToCommentState {
  toComment: true;
}

export interface PersonLink {
  label: string;
  path: string;
  state: ToCommentState | null;
}

export function makePersonLinks(actions: readonly PersonAction[], issueNumber: number): PersonLink[] {
  const links: (PersonLink | null)[] = actions.map((action: PersonAction): PersonLink | null => findPersonLink(action, issueNumber));
  return links.filter((link: PersonLink | null): link is PersonLink => link !== null);
}

export function makeIssuePersonLinks(actions: readonly PersonAction[], issueNumber: number, reasonComment: Comment | null): PersonLink[] {
  const otherActions = actions.filter((action: PersonAction) => action !== PersonAction.REASON);
  const links: PersonLink[] = makePersonLinks(otherActions, issueNumber);
  if (!actions.includes(PersonAction.REASON) || reasonComment !== null) {
    return links;
  }
  const relayPath: string = getIssuePath(issueNumber, "relay");
  return [{ label: "역할별 기록 보기", path: relayPath, state: null }, ...links];
}

export function findFirstPersonLink(guide: PersonGuide, issueNumber: number): PersonLink | null {
  if (guide.actions.length === 0) {
    return null;
  }
  const link: PersonLink | null = findPersonLink(guide.actions[0], issueNumber);
  if (link !== null) {
    return link;
  }
  return { label: "할 일 보기", path: getIssuePath(issueNumber, "overview"), state: null };
}

function findPersonLink(action: PersonAction, issueNumber: number): PersonLink | null {
  const path: string | null = findPersonActionPath(action, issueNumber);
  if (path === null) {
    return null;
  }
  return {
    label: PERSON_ACTION_TEXT[action],
    path,
    state: action === PersonAction.COMMENT ? { toComment: true } : null,
  };
}
