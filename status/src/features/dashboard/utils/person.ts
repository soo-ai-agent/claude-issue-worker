import { LOGS_PATH, TESTS_PATH, getIssuePath } from "@/config/paths";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import { type PersonReason, findPersonReason } from "@/features/dashboard/utils/person-why";
import { isStopComment } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github/comment";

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

export interface PersonGuide {
  readonly cause: PersonCause;
  readonly whatHappened: string;
  readonly steps: readonly string[];
  readonly actions: readonly PersonAction[];
}

export interface PersonGuideWithReason {
  readonly guide: PersonGuide;
  readonly reasonComment: Comment | null;
  readonly reason: PersonReason | null;
}

type GuideText = Omit<PersonGuide, "cause">;

const COMMENT_RESTARTS: string = "이슈에 코멘트로 어떻게 할지 알려 줘요. 그러면 일꾼이 다시 시작해요.";
const MANY_TIMES: string = "여러 번";

const GUIDE_BY_CAUSE: Record<PersonCause, GuideText> = {
  [PersonCause.HALTED]: {
    whatHappened: "자동 작업이 멈췄어요.",
    steps: ["멈춘 이유를 읽어요.", COMMENT_RESTARTS],
    actions: [PersonAction.REASON, PersonAction.COMMENT],
  },
  [PersonCause.WORKING_TOO_LONG]: {
    whatHappened: "작업이 2시간 넘게 끝나지 않았어요.",
    steps: ["로그에서 일꾼이 어디서 멈췄는지 봐요.", "이슈에 코멘트를 남겨요. 그러면 일꾼이 다시 시작해요."],
    actions: [PersonAction.LOGS, PersonAction.COMMENT],
  },
  [PersonCause.NOT_STARTED]: {
    whatHappened: "일꾼이 일을 이어 가지 못하고 있어요.",
    steps: ["이유를 읽어요.", "이슈에 코멘트로 답하거나 어떻게 할지 알려 줘요. 그러면 다시 시작해요."],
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
  [PersonCause.QUESTION]: {
    whatHappened: "무엇을 만들면 끝인지 적혀 있지 않아 시작하지 않았어요.",
    steps: ["질문을 읽어요.", "코멘트로 할 일과 완료 기준을 적어요. 그러면 시작해요."],
    actions: [PersonAction.COMMENT],
  },
  [PersonCause.NO_CHANGE]: {
    whatHappened: "일꾼이 바꾼 것 없이 끝냈어요.",
    steps: ["마지막 실행 결과를 읽어요.", "더 시킬 일이 있으면 코멘트를 남겨요.", "없으면 이슈 목록에서 이슈를 닫아요."],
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
    steps: ["테스트 결과에서 통과하지 못한 것을 봐요.", "고쳐서 다시 올려요.", "테스트와 리뷰를 다시 돌려요."],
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
    steps: ["테스트 설정에서 테스트 명령과 테스트 파일 위치를 적어요.", "테스트와 리뷰를 다시 돌려요."],
    actions: [PersonAction.SETTINGS, PersonAction.RERUN],
  },
  [PersonCause.FORBIDDEN_FILES]: {
    whatHappened: "손대면 안 되는 파일을 고치려 해서 멈췄어요.",
    steps: ["어떤 파일인지 읽어요.", "그 파일을 바꿔야 하면 직접 고쳐요.", "아니면 이슈에 코멘트로 다른 방법을 알려 줘요."],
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
    return LOGS_PATH;
  }
  if (action === PersonAction.SETTINGS) {
    return `${TESTS_PATH}/settings`;
  }
  return null;
}

function getGuideByCause(cause: PersonCause): PersonGuide {
  return { cause: cause, ...GUIDE_BY_CAUSE[cause] };
}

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

// 엔진이 남기는 문구와 같아야 한다. 예전 문구도 GitHub 에 남아 있어 함께 읽는다.
const STOP_PATTERNS: readonly (readonly [RegExp, PersonCause])[] = [
  [/^테스트가 (\d+)(?:회 실패|번 통과하지)/, PersonCause.TEST_ROUNDS],
  [/^리뷰(?:에서)? (\d+)(?:회 후에도|번 고쳐도)/, PersonCause.REVIEW_ROUNDS],
  [/^CI .*?(\d+)번/, PersonCause.CI_ROUNDS],
  [/^관문/, PersonCause.MERGE_FAILED],
  [/^테스.*(?:판정하지 못했어요|통과인지 알 수 없어요)/, PersonCause.TEST_UNKNOWN],
  [/^리뷰어가 (?:판정을 내지|통과인지 판단하지) 못했어요/, PersonCause.REVIEW_UNKNOWN],
  [/^테스트가 통과하지 못했어요\./, PersonCause.TEST_BY_PERSON],
  [/^설정\(\.github\/claude\.yml\)에|^테스트 설정이 비어/, PersonCause.SETTINGS_MISSING],
  [/고쳐 push 하지 않았어요|고치면 안 되는 파일/, PersonCause.FORBIDDEN_FILES],
  [/띄우지 못했어요|시작하지 못/, PersonCause.NEXT_FAILED],
  [/^작업이 끝까지 가지 못했어요/, PersonCause.WORK_FAILED],
  [/끝까지 가지 못했어요|비교하지 못|push 하지 못했어요|올리지 못해/, PersonCause.CHECK_FAILED],
];

const WARNING_MARK: RegExp = /^(?:⚠️|\s)+/u;

export function findStopGuide(body: string): PersonGuide | null {
  const firstLine: string = body.split("\n")[0].replace(WARNING_MARK, "");
  for (const [pattern, cause] of STOP_PATTERNS) {
    const match: RegExpExecArray | null = pattern.exec(firstLine);
    if (match !== null) {
      const guide: PersonGuide = getGuideByCause(cause);
      return match[1] === undefined ? guide : { ...guide, whatHappened: guide.whatHappened.replace(MANY_TIMES, `${match[1]}번`) };
    }
  }
  return null;
}

export const RESULT_START: string = "🤖 Claude 실행 결과";
const QUESTION_START: string = "❓";
const LIMIT_START: string = "⏸";

export function findGuideWithReason(state: StageState, comments: readonly Comment[]): PersonGuideWithReason | null {
  const guide: PersonGuide | null = findPersonGuide(state);
  if (guide === null) {
    return null;
  }
  if (guide.cause === PersonCause.LIMIT) {
    const limitComment: Comment | null = comments.findLast((comment: Comment): boolean => comment.body.startsWith(LIMIT_START)) ?? null;
    return { guide: guide, reasonComment: limitComment, reason: null };
  }
  const guideWithoutReason: PersonGuideWithReason = { guide: guide, reasonComment: null, reason: null };
  if (guide.cause !== PersonCause.HALTED && guide.cause !== PersonCause.NOT_STARTED) {
    return guideWithoutReason;
  }
  const lastComment: Comment | undefined = comments.findLast((comment: Comment): boolean =>
    isStopComment(comment) || comment.body.startsWith(QUESTION_START) || comment.body.startsWith(RESULT_START));
  if (lastComment === undefined) {
    return guideWithoutReason;
  }
  if (isStopComment(lastComment)) {
    const narrowed: PersonGuide = findStopGuide(lastComment.body) ?? guide;
    return { guide: narrowed, reasonComment: lastComment, reason: findPersonReason(narrowed.cause, lastComment, comments) };
  }
  if (guide.cause === PersonCause.HALTED) {
    return guideWithoutReason;
  }
  if (lastComment.body.startsWith(QUESTION_START)) {
    return { guide: getGuideByCause(PersonCause.QUESTION), reasonComment: lastComment, reason: null };
  }
  return { guide: getGuideByCause(PersonCause.NO_CHANGE), reasonComment: null, reason: findPersonReason(PersonCause.NO_CHANGE, lastComment, comments) };
}
