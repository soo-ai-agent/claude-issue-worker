import { PersonCause, Progress, Stage, type StageState } from "@/features/dashboard/types";
import { PersonAction, type PersonGuide, findStopGuide, getGuideByCause } from "@/features/dashboard/utils/person-guide-text";
import { type PersonReason, hasReason, makePersonReason, makeUndoneReason } from "@/features/dashboard/utils/person-why";
import { mergeAllComments } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github";
import type { PersonComments } from "@/types/shared";
import { CommentStart, isPersonComment, isReply, isStopComment } from "@/utils/comment-kind";

export enum WhyKind {
  NONE = "none",
  REASON = "reason",
  COMMENT = "comment",
}

export type PersonWhy = { kind: WhyKind.NONE } | { kind: WhyKind.REASON; reason: PersonReason } | { kind: WhyKind.COMMENT; comment: Comment };

export interface PersonGuideWithReason {
  guide: PersonGuide;
  why: PersonWhy;
}

export function findPersonGuide(state: StageState): PersonGuide | null {
  if (state.progress === Progress.NEEDS_PERSON) {
    return getGuideByCause(state.cause);
  }
  if (state.progress === Progress.LIMITED) {
    return getGuideByCause(PersonCause.LIMIT);
  }
  if (isWaitingForMerge(state)) {
    return getGuideByCause(PersonCause.MERGE);
  }
  return null;
}

export function isWaitingForMerge(state: StageState): boolean {
  return state.progress === Progress.WAITING && state.stage === Stage.MERGE;
}

export function findGuideWithReason(state: StageState, detail: PersonComments): PersonGuideWithReason | null {
  const guide: PersonGuide | null = findPersonGuide(state);
  if (guide === null) {
    return null;
  }
  const comments: Comment[] = mergeAllComments(detail);

  if (guide.cause === PersonCause.LIMIT) {
    const limitComment: Comment | undefined = comments.findLast((comment: Comment): boolean => comment.body.startsWith(CommentStart.LIMIT));
    return limitComment === undefined ? makeGuideOnly(guide) : { guide, why: { kind: WhyKind.COMMENT, comment: limitComment } };
  }
  if (!isCauseInComments(guide.cause)) {
    return makeGuideOnly(guide);
  }

  const causeComment: Comment | undefined = findCauseComment(comments);
  if (causeComment === undefined) {
    return makeGuideOnly(guide);
  }
  if (isStopComment(causeComment)) {
    if (guide.cause === PersonCause.HALTED && hasReplyAfter(detail, causeComment)) {
      return makeGuideOnly(getGuideByCause(PersonCause.REPLIED));
    }
    const stopGuide: PersonGuide = findStopGuide(causeComment.body) ?? guide;
    const reason: PersonReason = makePersonReason(stopGuide.cause, causeComment, comments);
    return { guide: stopGuide, why: hasReason(reason) ? { kind: WhyKind.REASON, reason } : { kind: WhyKind.COMMENT, comment: causeComment } };
  }
  if (guide.cause === PersonCause.HALTED) {
    return makeGuideOnly(guide);
  }
  if (causeComment.body.startsWith(CommentStart.QUESTION)) {
    return makeGuideOnly(getGuideByCause(PersonCause.QUESTION));
  }
  const reason: PersonReason = makeUndoneReason(causeComment);
  return { guide: getGuideByCause(PersonCause.NO_CHANGE), why: hasReason(reason) ? { kind: WhyKind.REASON, reason } : { kind: WhyKind.NONE } };
}

export function makeGuideOnly(guide: PersonGuide): PersonGuideWithReason {
  return { guide, why: { kind: WhyKind.NONE } };
}

function findCauseComment(comments: readonly Comment[]): Comment | undefined {
  const engineComments: Comment[] = comments.filter((comment: Comment): boolean => !isPersonComment(comment));
  return engineComments.findLast((comment: Comment): boolean => isStopComment(comment) || comment.body.startsWith(CommentStart.QUESTION) || comment.body.startsWith(CommentStart.WORK_REPORT));
}

// 엔진은 이슈의 코멘트만 답으로 읽고 PR 에 단 글은 읽지 않는다
function hasReplyAfter(detail: PersonComments, stopComment: Comment): boolean {
  return detail.comments.some((comment: Comment): boolean => isReply(comment) && comment.created_at > stopComment.created_at);
}

export function isCauseInComments(cause: PersonCause): boolean {
  return cause === PersonCause.HALTED || cause === PersonCause.NOT_STARTED;
}

export const PERSON_ACTION_TEXT: Record<PersonAction, string> = {
  [PersonAction.REASON]: "이유 보기",
  [PersonAction.TEST]: "테스트 결과 보기",
  [PersonAction.REVIEW]: "리뷰 보기",
  [PersonAction.PR]: "PR 보기",
  [PersonAction.MERGE]: "PR 보고 병합",
  [PersonAction.COMMENT]: "코멘트 남기기",
  [PersonAction.LOGS]: "로그 보기",
  [PersonAction.SETTINGS]: "테스트 설정 열기",
  [PersonAction.RERUN]: "테스트와 리뷰 다시 돌리기",
};

export type LinkAction = Exclude<PersonAction, PersonAction.RERUN>;

export function isLinkAction(action: PersonAction): action is LinkAction {
  return action !== PersonAction.RERUN;
}

export function getPersonActionPath(action: LinkAction, issueNumber: number): string {
  switch (action) {
    case PersonAction.REASON:
    case PersonAction.COMMENT:
      return `/issues/${issueNumber}/overview`;
    case PersonAction.TEST:
      return `/issues/${issueNumber}/test`;
    case PersonAction.REVIEW:
      return `/issues/${issueNumber}/review`;
    case PersonAction.PR:
    case PersonAction.MERGE:
      return `/issues/${issueNumber}/pr`;
    case PersonAction.LOGS:
      return `/logs?target=issue%23${issueNumber}`;
    case PersonAction.SETTINGS:
      return "/tests/settings";
  }
}
