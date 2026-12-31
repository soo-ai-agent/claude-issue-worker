import { TESTS_PATH, getIssueLogsPath, getIssuePath } from "@/config/paths";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { PersonAction, type PersonGuide, findStopGuide, getGuideByCause } from "@/features/dashboard/utils/person-guide-text";
import { type PersonReason, findPersonReason } from "@/features/dashboard/utils/person-why";
import { mergeAllComments } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github/comment";
import type { PersonComments } from "@/types/person-comments";
import { CommentStart, isReply, isStopComment } from "@/utils/comment-kind";

export interface PersonGuideWithReason {
  guide: PersonGuide;
  reasonComment: Comment | null;
  reason: PersonReason | null;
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
    return { guide, reasonComment: limitComment ?? null, reason: null };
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
    const reason: PersonReason | null = findPersonReason(stopGuide.cause, causeComment, comments);
    return { guide: stopGuide, reasonComment: causeComment, reason };
  }
  // 마지막 코멘트가 멈춤이 아니면 앞의 멈춤 코멘트는 지난 일이라 까닭으로 쓰지 않는다
  if (guide.cause === PersonCause.HALTED) {
    return makeGuideOnly(guide);
  }
  if (causeComment.body.startsWith(CommentStart.QUESTION)) {
    return makeGuideOnly(getGuideByCause(PersonCause.QUESTION));
  }
  return {
    guide: getGuideByCause(PersonCause.NO_CHANGE),
    reasonComment: null,
    reason: findPersonReason(PersonCause.NO_CHANGE, causeComment, comments),
  };
}

export function makeGuideOnly(guide: PersonGuide): PersonGuideWithReason {
  return { guide, reasonComment: null, reason: null };
}

function findCauseComment(comments: readonly Comment[]): Comment | undefined {
  return comments.findLast((comment: Comment): boolean => isStopComment(comment) || comment.body.startsWith(CommentStart.QUESTION) || comment.body.startsWith(CommentStart.WORK_REPORT));
}

// 엔진은 이슈의 코멘트만 답으로 읽으므로 PR 에 단 글은 세지 않는다.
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

const TAB_BY_ACTION: Partial<Record<PersonAction, string>> = {
  [PersonAction.REASON]: "overview",
  [PersonAction.TEST]: "test",
  [PersonAction.REVIEW]: "review",
  [PersonAction.PR]: "pr",
  [PersonAction.MERGE]: "pr",
  [PersonAction.COMMENT]: "overview",
};

export function findPersonActionPath(action: PersonAction, issueNumber: number): string | null {
  const tab: string | undefined = TAB_BY_ACTION[action];
  if (tab !== undefined) {
    return getIssuePath(issueNumber, tab);
  }
  if (action === PersonAction.LOGS) {
    return getIssueLogsPath(issueNumber);
  }
  if (action === PersonAction.SETTINGS) {
    return `${TESTS_PATH}/settings`;
  }
  return null;
}
