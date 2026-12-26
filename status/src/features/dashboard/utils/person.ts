import { LOGS_PATH, TESTS_PATH, issuePath } from "@/config/paths";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import { type PersonWhy, personWhy } from "@/features/dashboard/utils/person-why";
import { isStopComment } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github/comment";

// 사람이 확인해야 하는 일을 보여 주는 모든 화면이 이 파일의 표 하나를 쓴다(홈, 「지금」 줄, 사람 확인 필요, 이슈 목록, 이슈 머리).
// 까닭마다 무슨 일 / 할 일 / 버튼을 정한다. 규칙은 DESIGN.md 의 「사람이 확인해야 하는 일을 보여 줄 때」에 있다.

/** 할 일을 하러 가는 길입니다. 모두 이미 있는 화면과 동작이에요. */
export enum PersonAction {
  REASON = "reason",
  TEST = "test",
  REVIEW = "review",
  PR = "pr",
  MERGE = "merge",
  COMMENT = "comment",
  LOGS = "logs",
  SETTINGS = "settings",
  // 테스트와 리뷰 다시 돌리기. PR 번호를 아는 이슈 화면에서만 버튼으로 나온다
  RERUN = "rerun",
}

export interface PersonGuide {
  readonly cause: PersonCause;
  // 무슨 일인지 한 문장. 괄호 덧말, 라벨 이름, 개발 용어를 쓰지 않는다
  readonly what: string;
  // 사람이 할 일 1~3단계
  readonly steps: readonly string[];
  // 할 일을 하는 버튼. 앞의 것이 먼저 할 일이다
  readonly actions: readonly PersonAction[];
}

export interface PersonGuideOfDetail {
  readonly guide: PersonGuide;
  // 엔진이 남긴 멈춘 이유. 남기지 않았으면 null
  readonly why: Comment | null;
  // 그 이유와 역할의 결과 보고에서 뽑은 구체적인 까닭. 뽑지 못했으면 null 이고 화면은 why 원문을 보여 준다
  readonly reason: PersonWhy | null;
}

type GuideText = Omit<PersonGuide, "cause">;

const COMMENT_RESTARTS: string = "이슈에 코멘트로 어떻게 할지 알려 줘요. 그러면 일꾼이 다시 시작해요.";
// 횟수를 아는 화면(이슈 화면)은 이 말을 「3번」처럼 바꿔 쓴다
const MANY_TIMES: string = "여러 번";

const GUIDES: Record<PersonCause, GuideText> = {
  [PersonCause.HALTED]: {
    what: "자동 작업이 멈췄어요.",
    steps: ["멈춘 이유를 읽어요.", COMMENT_RESTARTS],
    actions: [PersonAction.REASON, PersonAction.COMMENT],
  },
  [PersonCause.STALE]: {
    what: "작업이 2시간 넘게 끝나지 않았어요.",
    steps: ["로그에서 일꾼이 어디서 멈췄는지 봐요.", "이슈에 코멘트를 남겨요. 그러면 일꾼이 다시 시작해요."],
    actions: [PersonAction.LOGS, PersonAction.COMMENT],
  },
  [PersonCause.NOT_STARTED]: {
    what: "일꾼이 일을 이어 가지 못하고 있어요.",
    steps: ["이유를 읽어요.", "이슈에 코멘트로 답하거나 어떻게 할지 알려 줘요. 그러면 다시 시작해요."],
    actions: [PersonAction.REASON, PersonAction.COMMENT],
  },
  [PersonCause.MERGE]: {
    what: "모든 확인을 통과했어요. 병합만 남았어요.",
    steps: ["PR 에서 바뀐 내용을 봐요.", "괜찮으면 병합해요."],
    actions: [PersonAction.MERGE],
  },
  [PersonCause.LIMIT]: {
    what: "사용량 한도에 걸려 쉬고 있어요.",
    steps: ["할 일은 없어요. 한도가 풀리면 스스로 이어서 해요."],
    actions: [],
  },
  [PersonCause.QUESTION]: {
    what: "무엇을 만들면 끝인지 적혀 있지 않아 시작하지 않았어요.",
    steps: ["질문을 읽어요.", "코멘트로 할 일과 완료 기준을 적어요. 그러면 시작해요."],
    actions: [PersonAction.COMMENT],
  },
  [PersonCause.NO_CHANGE]: {
    what: "일꾼이 바꾼 것 없이 끝냈어요.",
    steps: ["마지막 실행 결과를 읽어요.", "더 시킬 일이 있으면 코멘트를 남겨요.", "없으면 이슈 목록에서 이슈를 닫아요."],
    actions: [PersonAction.COMMENT],
  },
  [PersonCause.TEST_ROUNDS]: {
    what: `테스트가 ${MANY_TIMES} 통과하지 못해 멈췄어요.`,
    steps: ["테스트 결과에서 통과하지 못한 것을 봐요.", COMMENT_RESTARTS],
    actions: [PersonAction.TEST, PersonAction.COMMENT],
  },
  [PersonCause.TEST_UNKNOWN]: {
    what: "테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요.",
    steps: [
      "테스트 결과에서 확인하지 못한 것을 봐요.",
      "직접 확인해서 괜찮으면 PR 을 병합해요.",
      "아니면 테스트를 다시 돌리거나 이슈에 코멘트를 남겨요.",
    ],
    actions: [PersonAction.TEST, PersonAction.MERGE, PersonAction.COMMENT, PersonAction.RERUN],
  },
  [PersonCause.TEST_BY_PERSON]: {
    what: "직접 올린 변경이 테스트를 통과하지 못했어요.",
    steps: ["테스트 결과에서 통과하지 못한 것을 봐요.", "고쳐서 다시 올려요.", "테스트와 리뷰를 다시 돌려요."],
    actions: [PersonAction.TEST, PersonAction.RERUN],
  },
  [PersonCause.REVIEW_ROUNDS]: {
    what: `리뷰에서 ${MANY_TIMES} 고쳐도 고칠 점이 남아 멈췄어요.`,
    steps: ["리뷰에서 남은 고칠 점을 봐요.", COMMENT_RESTARTS],
    actions: [PersonAction.REVIEW, PersonAction.COMMENT],
  },
  [PersonCause.REVIEW_UNKNOWN]: {
    what: "리뷰어가 통과인지 판단하지 못했어요.",
    steps: [
      "리뷰에서 판단하지 못한 까닭을 봐요.",
      "직접 확인해서 괜찮으면 PR 을 병합해요.",
      "아니면 리뷰를 다시 돌리거나 이슈에 코멘트를 남겨요.",
    ],
    actions: [PersonAction.REVIEW, PersonAction.MERGE, PersonAction.COMMENT, PersonAction.RERUN],
  },
  [PersonCause.CI_ROUNDS]: {
    what: `자동 검사가 ${MANY_TIMES} 고쳐도 통과하지 못해 멈췄어요.`,
    steps: ["PR 에서 통과하지 못한 검사를 봐요.", COMMENT_RESTARTS],
    actions: [PersonAction.PR, PersonAction.COMMENT],
  },
  [PersonCause.MERGE_FAILED]: {
    what: "자동으로 병합하지 못했어요.",
    steps: ["PR 에서 병합을 막는 것이 있는지 봐요.", "직접 병합해요."],
    actions: [PersonAction.MERGE],
  },
  [PersonCause.NEXT_FAILED]: {
    what: "다음 단계를 시작하지 못해 멈췄어요.",
    steps: ["테스트와 리뷰를 다시 돌려요.", "또 멈추면 로그에서 까닭을 봐요."],
    actions: [PersonAction.RERUN, PersonAction.LOGS],
  },
  [PersonCause.SETTINGS_MISSING]: {
    what: "테스트 설정이 비어 있어 테스트하지 못했어요.",
    steps: ["테스트 설정에서 테스트 명령과 테스트 파일 위치를 적어요.", "테스트와 리뷰를 다시 돌려요."],
    actions: [PersonAction.SETTINGS, PersonAction.RERUN],
  },
  [PersonCause.FORBIDDEN_FILES]: {
    what: "손대면 안 되는 파일을 고치려 해서 멈췄어요.",
    steps: ["어떤 파일인지 읽어요.", "그 파일을 바꿔야 하면 직접 고쳐요.", "아니면 이슈에 코멘트로 다른 방법을 알려 줘요."],
    actions: [PersonAction.COMMENT],
  },
  [PersonCause.WORK_FAILED]: {
    what: "일꾼의 작업이 도중에 끊겼어요.",
    steps: ["로그에서 끊긴 까닭을 봐요.", "이슈에 코멘트를 남겨요. 그러면 일꾼이 다시 시작해요."],
    actions: [PersonAction.LOGS, PersonAction.COMMENT],
  },
  [PersonCause.CHECK_FAILED]: {
    what: "테스트나 리뷰가 도중에 끊겼어요.",
    steps: ["로그에서 끊긴 까닭을 봐요.", "테스트와 리뷰를 다시 돌려요."],
    actions: [PersonAction.LOGS, PersonAction.RERUN],
  },
};

/** 버튼의 글자와 가는 곳입니다. RERUN 은 가는 곳이 없고 이슈 화면이 버튼으로 그려요. */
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

const TAB_OF_ACTION: Partial<Record<PersonAction, string>> = {
  [PersonAction.REASON]: "overview",
  [PersonAction.TEST]: "test",
  [PersonAction.REVIEW]: "review",
  [PersonAction.PR]: "pr",
  [PersonAction.MERGE]: "pr",
  [PersonAction.COMMENT]: "overview",
};

/**
 * 버튼이 가는 주소를 돌려줍니다.
 *
 * @param action - 할 일.
 * @param issueNumber - 이슈 번호.
 * @returns 대시보드 안의 주소. 가는 곳이 없는 동작(다시 돌리기)이면 null.
 */
export function pathOfPersonAction(action: PersonAction, issueNumber: number): string | null {
  const tab: string | undefined = TAB_OF_ACTION[action];
  if (tab !== undefined) {
    return issuePath(issueNumber, tab);
  }
  if (action === PersonAction.LOGS) {
    return LOGS_PATH;
  }
  return action === PersonAction.SETTINGS ? `${TESTS_PATH}/settings` : null;
}

function guideOf(cause: PersonCause): PersonGuide {
  return { cause: cause, ...GUIDES[cause] };
}

/**
 * 사람이 할 일이 있는 상태면 무슨 일인지와 할 일을 돌려줍니다. 라벨만 보고 정하므로 코멘트를 읽기 전의 화면이 씁니다.
 *
 * @param state - 이슈의 단계와 진행 상태.
 * @returns 사람 확인, 병합 대기, 한도 대기면 그 안내. 그 밖에는 null.
 */
export function personGuide(state: StageState): PersonGuide | null {
  if (state.progress === Progress.NEEDS_PERSON) {
    return guideOf(state.cause);
  }
  if (state.progress === Progress.LIMITED) {
    return guideOf(PersonCause.LIMIT);
  }
  return state.progress === Progress.WAITING && state.stage === Stage.MERGE ? guideOf(PersonCause.MERGE) : null;
}

// 엔진이 남기는 멈춤 코멘트(⚠️)의 첫 줄로 까닭을 가린다. 위에서부터 먼저 맞는 것을 쓴다.
// 문구는 엔진의 shared/lib.sh halt_pr 를 부르는 곳, shared/notify-failure, watch/watch 에 있다. 예전 문구도 GitHub 에 남아 있어 함께 읽는다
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

/**
 * 멈춤 코멘트의 첫 줄로 까닭을 가리고 안내를 돌려줍니다. 몇 번 만에 멈췄는지 적혀 있으면 문장에 넣어요.
 *
 * @param body - 엔진이 남긴 ⚠️ 코멘트 본문.
 * @returns 아는 문구면 그 안내, 모르는 문구면 null.
 */
export function guideOfStopComment(body: string): PersonGuide | null {
  const firstLine: string = (body.split("\n")[0] ?? "").replace(/^(?:⚠️|\s)+/u, "");
  for (const [pattern, cause] of STOP_PATTERNS) {
    const match: RegExpExecArray | null = pattern.exec(firstLine);
    if (match !== null) {
      const guide: PersonGuide = guideOf(cause);
      return match[1] === undefined ? guide : { ...guide, what: guide.what.replace(MANY_TIMES, `${match[1]}번`) };
    }
  }
  return null;
}

/** 일꾼의 실행 결과 보고 첫머리. 개요 화면도 이 값으로 마지막 보고를 찾는다 */
export const RESULT_START: string = "🤖 Claude 실행 결과";
const QUESTION_START: string = "❓";
const LIMIT_START: string = "⏸";

/**
 * 코멘트를 읽은 화면의 안내입니다. 엔진이 남긴 코멘트를 읽어 까닭을 더 좁히고, 구체적인 까닭과 그 코멘트를 「왜」로 함께 돌려줍니다.
 * 마지막 실행 결과보다 먼저 남은 멈춤 코멘트는 지난 일이라 쓰지 않아요.
 *
 * @param state - 이슈의 단계와 진행 상태.
 * @param comments - 이슈와 PR 의 코멘트. 오래된 것부터.
 * @returns 사람이 할 일이 있으면 안내, 구체적인 까닭, 이유 코멘트. 없으면 null.
 */
export function personGuideOfDetail(state: StageState, comments: readonly Comment[]): PersonGuideOfDetail | null {
  const guide: PersonGuide | null = personGuide(state);
  if (guide === null) {
    return null;
  }
  if (guide.cause === PersonCause.LIMIT) {
    return { guide: guide, why: comments.findLast((comment: Comment): boolean => comment.body.startsWith(LIMIT_START)) ?? null, reason: null };
  }
  const nothing: PersonGuideOfDetail = { guide: guide, why: null, reason: null };
  if (guide.cause !== PersonCause.HALTED && guide.cause !== PersonCause.NOT_STARTED) {
    return nothing;
  }
  const last: Comment | undefined = comments.findLast((comment: Comment): boolean =>
    isStopComment(comment) || comment.body.startsWith(QUESTION_START) || comment.body.startsWith(RESULT_START));
  if (last === undefined) {
    return nothing;
  }
  if (isStopComment(last)) {
    const narrowed: PersonGuide = guideOfStopComment(last.body) ?? guide;
    return { guide: narrowed, why: last, reason: personWhy(narrowed.cause, last, comments) };
  }
  if (guide.cause === PersonCause.HALTED) {
    return nothing;
  }
  return last.body.startsWith(QUESTION_START)
    ? { guide: guideOf(PersonCause.QUESTION), why: last, reason: null }
    : { guide: guideOf(PersonCause.NO_CHANGE), why: null, reason: personWhy(PersonCause.NO_CHANGE, last, comments) };
}
