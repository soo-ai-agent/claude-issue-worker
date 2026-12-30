// 자동 작업이 멈췄을 때 사람에게 보여 줄 안내(무슨 일, 할 일, 버튼)를 고른다.
// 읽는 차례: 안내의 모양 → 안내 고르기 → 멈춤 코멘트에서 까닭 읽기 → 버튼 → 까닭마다 보여 줄 글
import { TESTS_PATH, getIssueLogsPath, getIssuePath } from "@/config/paths";
import { PersonCause, Progress, Stage, type StageState } from "@/features/dashboard/types";
import { type PersonReason, findPersonReason } from "@/features/dashboard/utils/person-why";
import { mergeAllComments } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github";
import type { PersonComments } from "@/types/shared";
import { CommentStart, isPersonComment, isStopComment } from "@/utils/comment-kind";

// ── 안내의 모양 ─────────────────────────────────────

// 사람이 누를 버튼
export enum PersonAction {
  REASON = "reason",
  TEST = "test",
  REVIEW = "review",
  PR = "pr",
  MERGE = "merge",
  COMMENT = "comment",
  LOGS = "logs",
  SETTINGS = "settings",
  RERUN = "rerun",
}

// 화면에는 whatHappened 가 「무슨 일」, steps 가 「할 일」, actions 가 버튼으로 보인다
export interface PersonGuide {
  cause: PersonCause;
  whatHappened: string;
  steps: string[];
  actions: PersonAction[];
}

export interface PersonGuideWithReason {
  guide: PersonGuide;
  reasonComment: Comment | null;
  reason: PersonReason | null;
}

// ── 안내 고르기 ─────────────────────────────────────

// 단계(라벨)만 보고 고른다. 사람이 할 일이 없으면 null 이다.
export function findPersonGuide(state: StageState): PersonGuide | null {
  if (state.progress === Progress.NEEDS_PERSON) {
    return getGuideByCause(state.cause);
  }
  if (state.progress === Progress.LIMITED) {
    return getGuideByCause(PersonCause.LIMIT);
  }
  if (state.progress === Progress.WAITING && state.stage === Stage.MERGE) {
    return getGuideByCause(PersonCause.MERGE);
  }
  return null;
}

// 코멘트까지 읽어 까닭을 더 좁힌다.
export function findGuideWithReason(
  state: StageState,
  detail: PersonComments,
): PersonGuideWithReason | null {
  const guide = findPersonGuide(state);
  if (guide === null) {
    return null;
  }
  const guideOnly = { guide, reasonComment: null, reason: null };
  const comments = mergeAllComments(detail);

  // 한도 대기는 언제 다시 도는지 적힌 코멘트를 함께 보여 준다.
  if (guide.cause === PersonCause.LIMIT) {
    const limitComment = comments.findLast((comment) =>
      comment.body.startsWith(CommentStart.LIMIT),
    );
    return { guide, reasonComment: limitComment ?? null, reason: null };
  }
  if (!isCauseInComments(guide.cause)) {
    return guideOnly;
  }

  // 멈춤, 질문, 일꾼의 보고 가운데 마지막 것이 지금의 까닭이다.
  const lastComment = comments.findLast(
    (comment) =>
      isStopComment(comment) ||
      comment.body.startsWith(CommentStart.QUESTION) ||
      comment.body.startsWith(CommentStart.WORK_REPORT),
  );
  if (lastComment === undefined) {
    return guideOnly;
  }
  if (isStopComment(lastComment)) {
    // 멈춘 뒤에 사람이 답을 남겼으면 일꾼이 곧 다시 시작한다.
    // 엔진은 이슈의 코멘트만 답으로 읽으므로 PR 에 단 글은 세지 않는다.
    const hasReplyAfterStop = detail.comments.some(
      (comment) => isReply(comment) && comment.created_at > lastComment.created_at,
    );
    if (guide.cause === PersonCause.HALTED && hasReplyAfterStop) {
      return { guide: getGuideByCause(PersonCause.REPLIED), reasonComment: null, reason: null };
    }
    const stopGuide = findStopGuide(lastComment.body) ?? guide;
    const reason = findPersonReason(stopGuide.cause, lastComment, comments);
    return { guide: stopGuide, reasonComment: lastComment, reason };
  }
  // 멈춤 라벨이 있는데 마지막 코멘트가 멈춤이 아니면, 앞의 멈춤 코멘트는 지난 일이라 까닭으로 쓰지 않는다.
  if (guide.cause === PersonCause.HALTED) {
    return guideOnly;
  }
  // 질문 코멘트는 늘 같은 글이라 까닭으로 다시 보여 주지 않는다. 답할 틀은 코멘트 칸에 채워 둔다
  if (lastComment.body.startsWith(CommentStart.QUESTION)) {
    return { guide: getGuideByCause(PersonCause.QUESTION), reasonComment: null, reason: null };
  }
  return {
    guide: getGuideByCause(PersonCause.NO_CHANGE),
    reasonComment: null,
    reason: findPersonReason(PersonCause.NO_CHANGE, lastComment, comments),
  };
}

// 엔진은 저장소를 고칠 수 있는 사람의 코멘트만 답으로 읽는다.
// 그 밖의 사람이나 다른 봇이 단 글에는 다시 시작하지 않는다.
const WRITER_ASSOCIATIONS = ["OWNER", "MEMBER", "COLLABORATOR"];

function isReply(comment: Comment): boolean {
  return isPersonComment(comment) && WRITER_ASSOCIATIONS.includes(comment.author_association);
}

// 라벨만으로는 까닭을 알 수 없어 코멘트를 읽어야 하는가
export function isCauseInComments(cause: PersonCause): boolean {
  return cause === PersonCause.HALTED || cause === PersonCause.NOT_STARTED;
}

function getGuideByCause(cause: PersonCause): PersonGuide {
  return { cause, ...GUIDE_BY_CAUSE[cause] };
}

// ── 멈춤 코멘트에서 까닭 읽기 ───────────────────────

// 멈춤 코멘트의 첫 줄이 어느 까닭인가. 위에서부터 보고 처음 맞는 줄을 쓴다.
// 엔진이 남기는 문구와 같아야 한다. 예전 문구도 GitHub 에 남아 있어 함께 읽는다. (\d+) 는 고친 횟수다.
const STOP_PATTERNS: [RegExp, PersonCause][] = [
  // 「테스트가 3번 통과하지 못해 멈췄어요」, 예전 「테스트가 3회 실패해」
  [/^테스트가 (\d+)(?:회 실패|번 통과하지)/, PersonCause.TEST_ROUNDS],
  // 「리뷰에서 3번 고쳐도 고칠 점이 남아」, 예전 「리뷰 3회 후에도」
  [/^리뷰(?:에서)? (\d+)(?:회 후에도|번 고쳐도)/, PersonCause.REVIEW_ROUNDS],
  // 「CI 자동 검사가 2번 고쳐도」, 예전 「CI 가 실패했어요(build). 고치기를 2번 했으니」
  [/^CI .*?(\d+)번/, PersonCause.CI_ROUNDS],
  // 「관문은 지났지만 자동으로 병합하지 못했어요」
  [/^관문/, PersonCause.MERGE_FAILED],
  // 「테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요」, 예전 「테스터가 통과/실패를 판정하지 못했어요」
  [/^테스.*(?:판정하지 못했어요|통과인지 알 수 없어요)/, PersonCause.TEST_UNKNOWN],
  // 「리뷰어가 통과인지 판단하지 못했어요」, 예전 「리뷰어가 판정을 내지 못했어요」
  [/^리뷰어가 (?:판정을 내지|통과인지 판단하지) 못했어요/, PersonCause.REVIEW_UNKNOWN],
  // 「테스트가 통과하지 못했어요.」 몇 번인지 없으면 사람이 올린 변경이다
  [/^테스트가 통과하지 못했어요\./, PersonCause.TEST_BY_PERSON],
  // 「테스트 설정이 비어 있어」, 예전 「설정(.github/claude.yml)에 CLAUDE_TEST_COMMAND 가 없어」
  [/^설정\(\.github\/claude\.yml\)에|^테스트 설정이 비어/, PersonCause.SETTINGS_MISSING],
  // 「일꾼이 고치면 안 되는 파일을 고쳐서」, 예전 「일꾼이 설정 파일을 고쳐 push 하지 않았어요」
  [/고쳐 push 하지 않았어요|고치면 안 되는 파일/, PersonCause.FORBIDDEN_FILES],
  // 「일꾼이 테스트를 시작하지 못해」, 예전 「리뷰어를 띄우지 못했어요」
  [/띄우지 못했어요|시작하지 못/, PersonCause.NEXT_FAILED],
  // 「작업이 끝까지 가지 못했어요」
  [/^작업이 끝까지 가지 못했어요/, PersonCause.WORK_FAILED],
  // 「리뷰가 끝까지 가지 못했어요」, 「바뀐 내용을 비교하지 못해」, 「테스트를 올리지 못해」
  [/끝까지 가지 못했어요|비교하지 못|push 하지 못했어요|올리지 못해/, PersonCause.CHECK_FAILED],
];

const WARNING_MARK = /^(?:⚠️|\s)+/u;

export function findStopGuide(body: string): PersonGuide | null {
  const firstLine = body.split("\n")[0].replace(WARNING_MARK, "");
  for (const [pattern, cause] of STOP_PATTERNS) {
    const match = pattern.exec(firstLine);
    if (match === null) {
      continue;
    }
    const guide = getGuideByCause(cause);
    const count = match[1];
    if (count === undefined) {
      return guide;
    }
    return { ...guide, whatHappened: guide.whatHappened.replace(MANY_TIMES, `${count}번`) };
  }
  return null;
}

// ── 버튼 ────────────────────────────────────────────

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

// 이슈 화면의 탭으로 가는 버튼
const TAB_BY_ACTION: Partial<Record<PersonAction, string>> = {
  [PersonAction.REASON]: "overview",
  [PersonAction.TEST]: "test",
  [PersonAction.REVIEW]: "review",
  [PersonAction.PR]: "pr",
  [PersonAction.MERGE]: "pr",
  [PersonAction.COMMENT]: "overview",
};

// 가는 곳이 없으면 null 이다. 「다시 돌리기」는 링크가 아니라 그 자리에서 실행하는 버튼이다.
export function findPersonActionPath(action: PersonAction, issueNumber: number): string | null {
  const tab = TAB_BY_ACTION[action];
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

// ── 까닭마다 보여 줄 글 ─────────────────────────────

const COMMENT_RESTARTS = "이슈에 코멘트로 어떻게 할지 알려 줘요. 그러면 일꾼이 다시 시작해요.";
// 몇 번인지 알면 「3번」으로 바꿔 보여 준다
const MANY_TIMES = "여러 번";

const GUIDE_BY_CAUSE: Record<PersonCause, Omit<PersonGuide, "cause">> = {
  [PersonCause.HALTED]: {
    whatHappened: "자동 작업이 멈췄어요.",
    steps: ["멈춘 이유를 읽어요.", COMMENT_RESTARTS],
    actions: [PersonAction.REASON, PersonAction.COMMENT],
  },
  [PersonCause.WORKING_TOO_LONG]: {
    whatHappened: "작업이 2시간 넘게 끝나지 않았어요.",
    steps: [
      "로그에서 일꾼이 어디서 멈췄는지 봐요.",
      "이슈에 코멘트를 남겨요. 그러면 일꾼이 다시 시작해요.",
    ],
    actions: [PersonAction.LOGS, PersonAction.COMMENT],
  },
  [PersonCause.NOT_STARTED]: {
    whatHappened: "일꾼이 일을 이어 가지 못하고 있어요.",
    steps: [
      "이유를 읽어요.",
      "이슈에 코멘트로 답하거나 어떻게 할지 알려 줘요. 그러면 다시 시작해요.",
    ],
    actions: [PersonAction.REASON, PersonAction.COMMENT],
  },
  [PersonCause.MERGE]: {
    whatHappened: "모든 확인을 통과했어요. 병합만 남았어요.",
    steps: ["PR 에서 바뀐 내용을 봐요.", "괜찮으면 병합해요."],
    actions: [PersonAction.MERGE],
  },
  [PersonCause.LIMIT]: {
    whatHappened: "사용량 한도에 걸려 쉬고 있어요.",
    steps: ["할 일은 없어요. 한도가 풀리면 스스로 이어서 해요."],
    actions: [],
  },
  [PersonCause.REPLIED]: {
    whatHappened: "답을 남겼어요. 일꾼이 다시 시작하기를 기다려요.",
    steps: ["할 일은 없어요. 일꾼이 다른 이슈를 작업 중이면 그 일이 끝난 뒤에 시작해요."],
    actions: [],
  },
  [PersonCause.QUESTION]: {
    whatHappened: "무엇을 만들면 끝인지 적혀 있지 않아 시작하지 않았어요.",
    steps: ["코멘트로 할 일과 완료 기준을 적어요. 그러면 시작해요."],
    actions: [PersonAction.COMMENT],
  },
  [PersonCause.NO_CHANGE]: {
    whatHappened: "일꾼이 바꾼 것 없이 끝냈어요.",
    steps: [
      "일꾼의 마지막 보고를 읽어요.",
      "더 시킬 일이 있으면 코멘트를 남겨요.",
      "없으면 이슈 화면 위쪽의 「이슈 닫기」로 닫아요.",
    ],
    actions: [PersonAction.COMMENT],
  },
  [PersonCause.TEST_ROUNDS]: {
    whatHappened: `테스트가 ${MANY_TIMES} 통과하지 못해 멈췄어요.`,
    steps: ["테스트 결과에서 통과하지 못한 것을 봐요.", COMMENT_RESTARTS],
    actions: [PersonAction.TEST, PersonAction.COMMENT],
  },
  [PersonCause.TEST_UNKNOWN]: {
    whatHappened: "테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요.",
    steps: [
      "테스트 결과에서 확인하지 못한 것을 봐요.",
      "직접 확인해서 괜찮으면 PR 을 병합해요.",
      "아니면 테스트를 다시 돌리거나 이슈에 코멘트를 남겨요.",
    ],
    actions: [PersonAction.TEST, PersonAction.MERGE, PersonAction.COMMENT, PersonAction.RERUN],
  },
  [PersonCause.TEST_BY_PERSON]: {
    whatHappened: "직접 올린 변경이 테스트를 통과하지 못했어요.",
    steps: [
      "테스트 결과에서 통과하지 못한 것을 봐요.",
      "고쳐서 다시 올려요.",
      "테스트와 리뷰를 다시 돌려요.",
    ],
    actions: [PersonAction.TEST, PersonAction.RERUN],
  },
  [PersonCause.REVIEW_ROUNDS]: {
    whatHappened: `리뷰에서 ${MANY_TIMES} 고쳐도 고칠 점이 남아 멈췄어요.`,
    steps: ["리뷰에서 남은 고칠 점을 봐요.", COMMENT_RESTARTS],
    actions: [PersonAction.REVIEW, PersonAction.COMMENT],
  },
  [PersonCause.REVIEW_UNKNOWN]: {
    whatHappened: "리뷰어가 통과인지 판단하지 못했어요.",
    steps: [
      "리뷰에서 판단하지 못한 까닭을 봐요.",
      "직접 확인해서 괜찮으면 PR 을 병합해요.",
      "아니면 리뷰를 다시 돌리거나 이슈에 코멘트를 남겨요.",
    ],
    actions: [PersonAction.REVIEW, PersonAction.MERGE, PersonAction.COMMENT, PersonAction.RERUN],
  },
  [PersonCause.CI_ROUNDS]: {
    whatHappened: `자동 검사가 ${MANY_TIMES} 고쳐도 통과하지 못해 멈췄어요.`,
    steps: ["PR 에서 통과하지 못한 검사를 봐요.", COMMENT_RESTARTS],
    actions: [PersonAction.PR, PersonAction.COMMENT],
  },
  [PersonCause.MERGE_FAILED]: {
    whatHappened: "자동으로 병합하지 못했어요.",
    steps: ["PR 에서 병합을 막는 것이 있는지 봐요.", "직접 병합해요."],
    actions: [PersonAction.MERGE],
  },
  [PersonCause.NEXT_FAILED]: {
    whatHappened: "다음 단계를 시작하지 못해 멈췄어요.",
    steps: ["테스트와 리뷰를 다시 돌려요.", "또 멈추면 로그에서 까닭을 봐요."],
    actions: [PersonAction.RERUN, PersonAction.LOGS],
  },
  [PersonCause.SETTINGS_MISSING]: {
    whatHappened: "테스트 설정이 비어 있어 테스트하지 못했어요.",
    steps: [
      "테스트 설정에서 테스트 명령과 테스트 파일 위치를 적어요.",
      "테스트와 리뷰를 다시 돌려요.",
    ],
    actions: [PersonAction.SETTINGS, PersonAction.RERUN],
  },
  [PersonCause.FORBIDDEN_FILES]: {
    whatHappened: "손대면 안 되는 파일을 고치려 해서 멈췄어요.",
    steps: [
      "어떤 파일인지 읽어요.",
      "그 파일을 바꿔야 하면 직접 고쳐요.",
      "아니면 이슈에 코멘트로 다른 방법을 알려 줘요.",
    ],
    actions: [PersonAction.COMMENT],
  },
  [PersonCause.WORK_FAILED]: {
    whatHappened: "일꾼의 작업이 도중에 끊겼어요.",
    steps: ["로그에서 끊긴 까닭을 봐요.", "이슈에 코멘트를 남겨요. 그러면 일꾼이 다시 시작해요."],
    actions: [PersonAction.LOGS, PersonAction.COMMENT],
  },
  [PersonCause.CHECK_FAILED]: {
    whatHappened: "테스트나 리뷰가 도중에 끊겼어요.",
    steps: ["로그에서 끊긴 까닭을 봐요.", "테스트와 리뷰를 다시 돌려요."],
    actions: [PersonAction.LOGS, PersonAction.RERUN],
  },
};
