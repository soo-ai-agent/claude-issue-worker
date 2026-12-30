import { PersonCause } from "@/features/dashboard/types";
import { getStopTitle } from "@/features/dashboard/utils/comment-title";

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
  cause: PersonCause;
  whatHappened: string;
  steps: string[];
  actions: PersonAction[];
}

export function getGuideByCause(cause: PersonCause): PersonGuide {
  return { cause, ...GUIDE_BY_CAUSE[cause] };
}

// 엔진이 남기는 문구와 같아야 한다. 예전 문구도 GitHub 에 남아 있어 함께 읽는다.
// 위에서부터 처음 맞는 줄을 쓰므로 차례를 바꾸지 않는다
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

export function findStopGuide(body: string): PersonGuide | null {
  const title = getStopTitle(body);
  for (const [pattern, cause] of STOP_PATTERNS) {
    const match = pattern.exec(title);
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

const COMMENT_RESTARTS = "이슈에 코멘트로 어떻게 할지 알려 줘요. 그러면 일꾼이 다시 시작해요.";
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
