import { type LinkAction, PERSON_ACTION_TEXT, type PersonWhy, WhyKind, getPersonActionPath, isLinkAction } from "@/features/dashboard/utils/person";
import { PersonAction, type PersonGuide } from "@/features/dashboard/utils/person-guide-text";

export interface PersonLink {
  label: string;
  path: string;
  isCommentLink: boolean;
}

export function makePersonLinks(actions: readonly PersonAction[], issueNumber: number): PersonLink[] {
  const linkActions: LinkAction[] = actions.filter(isLinkAction);
  return linkActions.map((action: LinkAction): PersonLink => makePersonLink(action, issueNumber));
}

export function makeIssuePersonLinks(actions: readonly PersonAction[], issueNumber: number, why: PersonWhy): PersonLink[] {
  const otherActions: PersonAction[] = actions.filter((action: PersonAction): boolean => action !== PersonAction.REASON);
  const links: PersonLink[] = makePersonLinks(otherActions, issueNumber);
  if (!actions.includes(PersonAction.REASON) || why.kind !== WhyKind.NONE) {
    return links;
  }
  return [{ label: "역할별 기록 보기", path: `/issues/${issueNumber}/relay`, isCommentLink: false }, ...links];
}

export function findFirstPersonLink(guide: PersonGuide, issueNumber: number): PersonLink | null {
  if (guide.actions.length === 0) {
    return null;
  }
  const firstAction: PersonAction = guide.actions[0];
  if (isLinkAction(firstAction)) {
    return makePersonLink(firstAction, issueNumber);
  }
  return { label: "할 일 보기", path: `/issues/${issueNumber}/overview`, isCommentLink: false };
}

function makePersonLink(action: LinkAction, issueNumber: number): PersonLink {
  return { label: PERSON_ACTION_TEXT[action], path: getPersonActionPath(action, issueNumber), isCommentLink: action === PersonAction.COMMENT };
}
