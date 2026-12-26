import type { PersonAnswer } from "@/features/dashboard/types/person-answer";
import type { PersonAsk } from "@/features/dashboard/types/person-ask";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { PersonKind } from "@/features/dashboard/types/person-kind";
import { Progress } from "@/features/dashboard/types/progress";
import { PersonAction } from "@/features/dashboard/utils/person-action";
import { type PersonWhy, personWhy, targetOf } from "@/features/dashboard/utils/person-why";
import { isStopComment } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github/comment";

// 사람이 확인해야 하는 일을 보여 주는 모든 화면이 이 파일의 표 하나를 쓴다(홈, 「지금」 줄, 사람 확인 필요, 이슈 목록, 이슈 머리).
// 까닭마다 부탁의 종류 / 부탁 한 문장 / 고를 수 있는 답 / 멈춘 까닭을 정한다. 규칙은 DESIGN.md 의 「사람이 확인해야 하는 일을 보여 줄 때」에 있다.

export interface PersonGuide {
  readonly cause: PersonCause;
  readonly kind: PersonKind;
  // 사람에게 바라는 것 한 문장. 카드에서 가장 크게 보인다
  readonly ask: PersonAsk;
  // 고를 수 있는 답 2~3개. 첫 답이 추천하는 답이다. 할 일이 없으면 비어 있다
  readonly answers: readonly PersonAnswer[];
  // 멈춘 까닭 한 문장. 괄호 덧말, 라벨 이름, 개발 용어를 쓰지 않는다
  readonly what: string;
}

export interface PersonGuideOfDetail {
  readonly guide: PersonGuide;
  // 엔진이 남긴 멈춘 이유. 남기지 않았으면 null
  readonly why: Comment | null;
  // 그 이유와 역할의 결과 보고에서 뽑은 구체적인 까닭. 뽑지 못했으면 null 이고 화면은 why 원문을 보여 준다
  readonly reason: PersonWhy | null;
}

interface GuideText {
  readonly kind: PersonKind;
  // 대상을 모를 때의 부탁. 「확인해 주세요」로만 끝내지 않고 무엇을 어떻게 할지 적는다
  readonly ask: string;
  // 대상을 뽑았을 때의 부탁. 이 두 조각 사이에 대상이 들어간다
  readonly askAbout?: readonly [string, string];
  readonly answers: readonly PersonAnswer[];
  readonly what: string;
}

// 횟수를 아는 화면(코멘트를 읽은 화면)은 이 말을 「3번」처럼 바꿔 쓴다
const MANY_TIMES: string = "여러 번";

const MERGE_IT: PersonAnswer = { when: "괜찮아요", does: "병합하러 가기", action: PersonAction.MERGE };
const WRITE_PROBLEM: PersonAnswer = { when: "문제가 있어요", does: "고칠 점 적기", action: PersonAction.COMMENT };
const TRY_AGAIN: PersonAnswer = { when: "모르겠어요", does: "다시 시켜 보기", action: PersonAction.RERUN };
const CHANGE_ISSUE: PersonAnswer = { when: "할 일을 바꿀래요", does: "이슈 고치기", action: PersonAction.EDIT };
const SEE_LOGS: PersonAnswer = { when: "까닭이 궁금해요", does: "로그 보기", action: PersonAction.LOGS };
const RESTART: PersonAnswer = {
  when: "다시 시킬래요", does: "코멘트 쓰러 가기", action: PersonAction.COMMENT, note: "코멘트 칸으로 가요. 「다시 해 주세요」라고 적어서 남기면 일꾼이 다시 시작해요.",
};
const RUN_CHECKS: readonly PersonAnswer[] = [{ when: "다시 해 볼게요", does: "테스트와 리뷰 다시 돌리기", action: PersonAction.RERUN }, SEE_LOGS];
const IF_UNSURE: string = "코멘트 칸으로 가요. 잘 모르겠으면 「알아서 고쳐 주세요」라고만 적어도 일꾼이 다시 시작해요.";

const GUIDES: Record<PersonCause, GuideText> = {
  [PersonCause.HALTED]: {
    kind: PersonKind.ANSWER,
    ask: "멈춘 일을 어떻게 이어 갈지 코멘트로 알려 주세요.",
    answers: [{ when: "방법을 알려 줄게요", does: "코멘트 쓰러 가기", action: PersonAction.COMMENT }, TRY_AGAIN],
    what: "자동 작업이 멈췄어요.",
  },
  [PersonCause.STALE]: {
    kind: PersonKind.DO,
    ask: "멈춘 작업이 다시 시작하도록 「다시 해 주세요」라고 코멘트를 남겨 주세요.",
    answers: [RESTART, SEE_LOGS],
    what: "작업이 2시간 넘게 끝나지 않았어요.",
  },
  [PersonCause.NOT_STARTED]: {
    kind: PersonKind.ANSWER,
    ask: "일꾼이 이어서 할 일을 코멘트로 알려 주세요.",
    answers: [{ when: "할 일을 알려 줄게요", does: "코멘트 쓰러 가기", action: PersonAction.COMMENT }, CHANGE_ISSUE],
    what: "일꾼이 일을 이어 가지 못하고 있어요.",
  },
  [PersonCause.MERGE]: {
    kind: PersonKind.DECIDE,
    ask: "PR 의 바뀐 내용을 보고, 병합할지 정해 주세요.",
    answers: [MERGE_IT, WRITE_PROBLEM],
    what: "모든 확인을 통과했어요. 병합은 사람이 정해요.",
  },
  [PersonCause.LIMIT]: {
    kind: PersonKind.WAIT,
    ask: "할 일은 없어요. 사용량 한도가 풀릴 때까지 기다려 주세요.",
    answers: [],
    what: "사용량 한도에 걸려 쉬고 있어요. 한도가 풀리면 스스로 이어서 해요.",
  },
  [PersonCause.QUESTION]: {
    kind: PersonKind.ANSWER,
    ask: "무엇이 되면 이 일이 끝난 것인지(완료 기준) 코멘트로 알려 주세요.",
    answers: [
      { when: "지금 알려 줄게요", does: "완료 기준 적기", action: PersonAction.COMMENT, note: "코멘트 칸으로 가요. 첫 줄에 「## 완료 기준」, 그 아래에 「- 」로 한 줄씩 적으면 시작해요." },
      CHANGE_ISSUE,
    ],
    what: "무엇을 만들면 끝인지 적혀 있지 않아 시작하지 않았어요.",
  },
  [PersonCause.NO_CHANGE]: {
    kind: PersonKind.DECIDE,
    ask: "이 이슈에 더 시킬 일이 남았는지 정해 주세요.",
    answers: [
      { when: "남았어요", does: "시킬 일 적기", action: PersonAction.COMMENT },
      { when: "다 됐어요", does: "이슈 닫으러 가기", action: PersonAction.CLOSE },
    ],
    what: "일꾼이 바꾼 것 없이 끝냈어요.",
  },
  [PersonCause.TEST_ROUNDS]: {
    kind: PersonKind.ANSWER,
    ask: "통과하지 못한 테스트에서 어떤 결과가 맞는지 코멘트로 알려 주세요.",
    askAbout: ["「", "」에서 어떤 결과가 맞는지 코멘트로 알려 주세요."],
    answers: [{ when: "알려 줄게요", does: "맞는 결과 적기", action: PersonAction.COMMENT, note: IF_UNSURE }, CHANGE_ISSUE],
    what: `테스트가 ${MANY_TIMES} 통과하지 못해 멈췄어요.`,
  },
  [PersonCause.TEST_UNKNOWN]: {
    kind: PersonKind.DO,
    ask: "PR 의 바뀐 내용이 이슈에 적은 대로 되는지 직접 써 보고, 되면 병합해 주세요.",
    askAbout: ["「", "」가 맞는지 직접 확인하고, 맞으면 병합해 주세요."],
    answers: [MERGE_IT, WRITE_PROBLEM, TRY_AGAIN],
    what: "테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요.",
  },
  [PersonCause.TEST_BY_PERSON]: {
    kind: PersonKind.DO,
    ask: "직접 올린 코드를 테스트에 통과하도록 고쳐서 다시 올려 주세요.",
    askAbout: ["「", "」가 되도록, 직접 올린 코드를 고쳐서 다시 올려 주세요."],
    answers: [
      { when: "고쳐서 올렸어요", does: "테스트와 리뷰 다시 돌리기", action: PersonAction.RERUN },
      { when: "대신 고쳐 주세요", does: "일꾼에게 시키기", action: PersonAction.COMMENT },
    ],
    what: "직접 올린 변경이 테스트를 통과하지 못했어요.",
  },
  [PersonCause.REVIEW_ROUNDS]: {
    kind: PersonKind.DECIDE,
    ask: "리뷰에 남은 고칠 점을 더 고칠지, 그대로 둘지 정해 주세요.",
    askAbout: ["리뷰에 남은 고칠 점 ", "개를 더 고칠지, 그대로 둘지 정해 주세요."],
    answers: [
      { when: "더 고쳐야 해요", does: "고칠 방법 적기", action: PersonAction.COMMENT, note: IF_UNSURE },
      { when: "그대로 둬도 돼요", does: "병합하러 가기", action: PersonAction.MERGE },
    ],
    what: `리뷰에서 ${MANY_TIMES} 고쳐도 고칠 점이 남아 멈췄어요.`,
  },
  [PersonCause.REVIEW_UNKNOWN]: {
    kind: PersonKind.DO,
    ask: "PR 의 바뀐 내용이 이슈에 적은 대로인지 직접 보고, 맞으면 병합해 주세요.",
    askAbout: ["리뷰어가 못 본 「", "」 내용을 직접 확인하고, 괜찮으면 병합해 주세요."],
    answers: [MERGE_IT, WRITE_PROBLEM, TRY_AGAIN],
    what: "리뷰어가 통과인지 판단하지 못했어요.",
  },
  [PersonCause.CI_ROUNDS]: {
    kind: PersonKind.ANSWER,
    ask: "통과하지 못한 자동 검사를 어떻게 고칠지 코멘트로 알려 주세요.",
    askAbout: ["통과하지 못한 자동 검사 「", "」를 어떻게 고칠지 코멘트로 알려 주세요."],
    answers: [{ when: "알려 줄게요", does: "고칠 방법 적기", action: PersonAction.COMMENT, note: IF_UNSURE }, SEE_LOGS],
    what: `자동 검사가 ${MANY_TIMES} 고쳐도 통과하지 못해 멈췄어요.`,
  },
  [PersonCause.MERGE_FAILED]: {
    kind: PersonKind.DO,
    ask: "PR 화면에서 병합을 막는 것을 풀고 직접 병합해 주세요.",
    answers: [
      { when: "직접 할게요", does: "병합하러 가기", action: PersonAction.MERGE },
      { when: "모르겠어요", does: "일꾼에게 맡기기", action: PersonAction.COMMENT, note: "코멘트 칸으로 가요. 「병합을 막는 것을 고쳐 주세요」라고 적어서 남기면 일꾼이 다시 시작해요." },
    ],
    what: "자동으로 병합하지 못했어요.",
  },
  [PersonCause.NEXT_FAILED]: {
    kind: PersonKind.DO,
    ask: "시작하지 못한 테스트와 리뷰를 다시 돌려 주세요.",
    answers: RUN_CHECKS,
    what: "다음 단계를 시작하지 못해 멈췄어요.",
  },
  [PersonCause.SETTINGS_MISSING]: {
    kind: PersonKind.DO,
    ask: "테스트 설정의 빈칸(테스트 명령과 테스트 파일 위치)을 채워 주세요.",
    answers: [
      { when: "채울게요", does: "테스트 설정 열기", action: PersonAction.SETTINGS },
      { when: "다 채웠어요", does: "테스트와 리뷰 다시 돌리기", action: PersonAction.RERUN },
    ],
    what: "테스트 설정이 비어 있어 테스트하지 못했어요.",
  },
  [PersonCause.FORBIDDEN_FILES]: {
    kind: PersonKind.DECIDE,
    ask: "일꾼이 손대면 안 되는 파일을 직접 고칠지, 다른 방법으로 할지 정해 주세요.",
    askAbout: ["「", "」 파일을 직접 고칠지, 다른 방법으로 할지 정해 주세요."],
    answers: [
      { when: "다른 방법으로 해요", does: "방법 적기", action: PersonAction.COMMENT },
      { when: "직접 고쳤어요", does: "테스트와 리뷰 다시 돌리기", action: PersonAction.RERUN },
    ],
    what: "손대면 안 되는 파일을 고치려 해서 멈췄어요.",
  },
  [PersonCause.WORK_FAILED]: {
    kind: PersonKind.DO,
    ask: "끊긴 작업이 다시 시작하도록 「다시 해 주세요」라고 코멘트를 남겨 주세요.",
    answers: [RESTART, SEE_LOGS],
    what: "일꾼의 작업이 도중에 끊겼어요.",
  },
  [PersonCause.CHECK_FAILED]: {
    kind: PersonKind.DO,
    ask: "도중에 끊긴 테스트와 리뷰를 다시 돌려 주세요.",
    answers: RUN_CHECKS,
    what: "테스트나 리뷰가 도중에 끊겼어요.",
  },
};

function guideOf(cause: PersonCause): PersonGuide {
  const text: GuideText = GUIDES[cause];
  return { cause: cause, kind: text.kind, ask: { before: text.ask, target: null, after: "" }, answers: text.answers, what: text.what };
}

/** 부탁을 한 줄 글로 잇습니다. 이슈 목록의 칸, 「지금」 줄처럼 글자만 쓰는 곳이 써요. */
export function askText(ask: PersonAsk): string {
  return `${ask.before}${ask.target ?? ""}${ask.after}`;
}

/**
 * 사람이 할 일이 있는 상태면 부탁과 고를 수 있는 답을 돌려줍니다. 라벨만 보고 정하므로 코멘트를 읽기 전의 화면이 씁니다.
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

const ASK_LINE: RegExp = /^- \*\*사람이 할 일\*\*: (.+)$/m;
// 부탁은 한 문장이고 「~해 주세요」로 끝난다. 예전 코멘트의 여러 문장짜리 할 일은 부탁으로 쓰지 않는다
const ONE_ASK: RegExp = /^(?!.*[.!?] ).*주세요\.?$/;
// 코멘트는 GitHub 에서 읽는 사람에게 쓴 글이라 어디인지부터 적는다. 대시보드 안에서는 군더더기다
const PLACE_WORDS: RegExp = /대시보드의 이 이슈 화면에서 |이 PR 의 /g;
const RERUN_WORDS: string = "다시 돌리기";

/**
 * 멈춤 코멘트의 「사람이 할 일」 줄을 부탁 문장으로 돌려줍니다.
 *
 * @param body - 엔진이 남긴 ⚠️ 코멘트 본문.
 * @returns 부탁 한 문장. 그 줄이 없거나 한 문장의 부탁이 아니면 null.
 */
export function askLineOfStopComment(body: string): string | null {
  const line: string = (ASK_LINE.exec(body)?.[1] ?? "").trim();
  return ONE_ASK.test(line) ? line.replace(PLACE_WORDS, "").replaceAll("`", "") : null;
}

// 돌려 볼 명령이 무엇을 하는 것인지 부르는 말. 위에서부터 먼저 맞는 것을 쓴다
const COMMAND_NAMES: readonly (readonly [RegExp, string])[] = [[/build/, "빌드"], [/lint/, "코드 검사"], [/test/, "테스트"]];

/** 부탁에 뽑은 대상을 넣습니다. 엔진이 적은 부탁이 있으면 그것을 먼저 씁니다. */
function askWithTarget(guide: PersonGuide, askLine: string | null, reason: PersonWhy | null): PersonAsk {
  if (askLine !== null) {
    return { before: "", target: askLine, after: "" };
  }
  const askAbout: readonly [string, string] | null = GUIDES[guide.cause].askAbout ?? null;
  if (reason === null || reason.target === null || askAbout === null) {
    return guide.ask;
  }
  if (reason.commands.length === 1 && reason.others === 0) {
    const name: string = COMMAND_NAMES.find(([pattern]: readonly [RegExp, string]): boolean => pattern.test(reason.commands[0]))?.[1] ?? "아래 명령";
    return { before: `${name}${name === "아래 명령" ? "이" : "가"} 되는지 직접 돌려 보고, 되면 병합해 주세요.`, target: null, after: "" };
  }
  return { before: askAbout[0], target: reason.target, after: reason.others === 0 ? askAbout[1] : askAbout[1].replace("」", `」 외 ${reason.others}개`) };
}

/** 코멘트에서 읽은 부탁과 대상으로 안내를 다듬습니다. */
function guideWithAsk(guide: PersonGuide, askLine: string | null, reason: PersonWhy | null): PersonGuide {
  const ask: PersonAsk = askWithTarget(guide, askLine, reason);
  // 테스터나 리뷰어가 결과를 남기지 못해 다시 돌려 달라는 부탁이면, 병합이 아니라 다시 돌리기를 추천한다
  const hasNoResult: boolean = guide.answers.includes(TRY_AGAIN) && askLine?.includes(RERUN_WORDS) === true;
  return hasNoResult ? { ...guide, kind: PersonKind.DO, ask: ask, answers: RUN_CHECKS } : { ...guide, ask: ask };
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
    const reason: PersonWhy | null = personWhy(narrowed.cause, last, comments);
    const asked: PersonGuide = guideWithAsk(narrowed, askLineOfStopComment(last.body), reason);
    // 항목 하나가 부탁 문장에 이미 다 들어갔으면 아래에 또 적지 않는다
    const isAlreadyAsked: boolean = reason?.items.length === 1 && targetOf(reason.items[0]) === asked.ask.target;
    return { guide: asked, why: last, reason: reason === null || !isAlreadyAsked ? reason : { ...reason, items: [] } };
  }
  if (guide.cause === PersonCause.HALTED) {
    return nothing;
  }
  return last.body.startsWith(QUESTION_START)
    ? { guide: guideOf(PersonCause.QUESTION), why: last, reason: null }
    : { guide: guideOf(PersonCause.NO_CHANGE), why: null, reason: personWhy(PersonCause.NO_CHANGE, last, comments) };
}
