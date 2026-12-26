import { expect, test } from "vitest";

import { type PersonGuide, askLineOfStopComment, askText, guideOfStopComment, personGuide, personGuideOfDetail } from "./person";
import { PersonAction, pathOfPersonAction } from "./person-action";
import { stageSentence } from "./stage";

import { Stage } from "@/features/dashboard/types/stage";
import { PersonKind } from "@/features/dashboard/types/person-kind";
import type { PersonAnswer } from "@/features/dashboard/types/person-answer";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import type { Comment } from "@/types/github/comment";

function comment(body: string, createdAt: string = "2026-01-01T00:00:00Z"): Comment {
  return { body: body, created_at: createdAt } as Comment;
}

function person(cause: PersonCause): StageState {
  return { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause: cause };
}

const HALTED: StageState = person(PersonCause.HALTED);
const NOT_STARTED: StageState = person(PersonCause.NOT_STARTED);
const MERGE: StageState = { progress: Progress.WAITING, stage: Stage.MERGE };
const LIMITED: StageState = { progress: Progress.LIMITED, stage: Stage.WORK };

function actionsOf(guide: PersonGuide | null | undefined): PersonAction[] {
  return (guide?.answers ?? []).map((answer: PersonAnswer): PersonAction => answer.action);
}

test("라벨만 아는 화면은 까닭마다 부탁, 종류, 답을 같은 표에서 받는다", () => {
  const halted = personGuide(HALTED);
  expect(halted).toMatchObject({ kind: PersonKind.ANSWER, what: "자동 작업이 멈췄어요." });
  expect(halted === null ? "" : askText(halted.ask)).toBe("멈춘 일을 어떻게 이어 갈지 코멘트로 알려 주세요.");
  expect(personGuide(MERGE)?.kind).toBe(PersonKind.DECIDE);
  expect(actionsOf(personGuide(MERGE))).toEqual([PersonAction.MERGE, PersonAction.COMMENT]);
  expect(actionsOf(personGuide(person(PersonCause.STALE)))).toEqual([PersonAction.COMMENT, PersonAction.LOGS]);
  expect(personGuide(LIMITED)).toMatchObject({ kind: PersonKind.WAIT, answers: [] });
});

test("사람이 할 일이 없는 상태에는 안내가 없다", () => {
  expect(personGuide({ progress: Progress.WAITING, stage: Stage.TEST })).toBeNull();
  expect(personGuide({ progress: Progress.RUNNING, stage: Stage.MERGE, since: "" })).toBeNull();
});

test.each(Object.values(PersonCause))("까닭 %s 의 부탁은 「~해 주세요」로 끝나고 막연하지 않으며, 답은 2~3개다", (cause: PersonCause) => {
  const guide = personGuide(cause === PersonCause.LIMIT ? LIMITED : cause === PersonCause.MERGE ? MERGE : person(cause));
  if (guide === null) {
    throw new Error("안내가 없어요");
  }
  const ask: string = askText(guide.ask);
  expect(ask).toMatch(/주세요\.$/);
  expect(ask).not.toMatch(/확인해 주세요\.$/);
  expect(`${ask}${guide.what}`).not.toMatch(/claude-/);
  expect(guide.answers.length).toBe(guide.kind === PersonKind.WAIT ? 0 : Math.min(3, Math.max(2, guide.answers.length)));
});

test("목록, 「지금」 줄의 한 문장은 표의 부탁과 같은 말이다", () => {
  expect(stageSentence(HALTED)).toBe("멈춘 일을 어떻게 이어 갈지 코멘트로 알려 주세요.");
  expect(stageSentence(MERGE)).toBe("PR 의 바뀐 내용을 보고, 병합할지 정해 주세요.");
  expect(stageSentence(LIMITED)).toBe("할 일은 없어요. 사용량 한도가 풀릴 때까지 기다려 주세요.");
});

test("멈춤 코멘트의 「사람이 할 일」은 한 문장의 부탁일 때만 쓴다", () => {
  const line = (text: string): string => `⚠️ 멈췄어요.\n\n- **왜**: 까닭\n- **사람이 할 일**: ${text}\n- 로그: x`;
  expect(askLineOfStopComment(line("화면 쪽 `빌드`가 되는지 직접 돌려 보고, 되면 병합해 주세요."))).toBe("화면 쪽 빌드가 되는지 직접 돌려 보고, 되면 병합해 주세요.");
  expect(askLineOfStopComment(line("설정(.github/claude.yml)을 이 PR 의 이슈에 코멘트로 알려 주세요."))).toBe("설정(.github/claude.yml)을 이슈에 코멘트로 알려 주세요.");
  // 예전 코멘트는 할 수 있는 일을 여러 문장으로 늘어놓았다
  expect(askLineOfStopComment(line("못 한 확인을 직접 해 보고, 괜찮으면 PR 을 병합해 주세요. 더 고칠 것이 있으면 이슈에 코멘트를 남겨 주세요."))).toBeNull();
  expect(askLineOfStopComment(line("이 이슈에 코멘트를 달면 다음 확인 때 다시 착수해요."))).toBeNull();
  expect(askLineOfStopComment("⚠️ 멈췄어요.")).toBeNull();
});

test("결과를 남기지 못해 다시 돌려 달라는 부탁이면 병합이 아니라 다시 돌리기를 추천한다", () => {
  const stop: Comment = comment("⚠️ 테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요.\n\n- **사람이 할 일**: 대시보드의 이 이슈 화면에서 「테스트와 리뷰 다시 돌리기」를 눌러 주세요.");
  const guide = personGuideOfDetail(HALTED, [stop])?.guide;
  expect(actionsOf(guide)).toEqual([PersonAction.RERUN, PersonAction.LOGS]);
  expect(guide?.ask.target).toBe("「테스트와 리뷰 다시 돌리기」를 눌러 주세요.");
});

// [엔진이 남기는 첫 줄, 까닭, 화면의 무슨 일]. 예전 문구와 지금 문구를 함께 둔다
const STOP_CASES: readonly (readonly [string, PersonCause, string])[] = [
  ["⚠️ 테스트가 3회 실패해 자동 재작업을 멈춰요. 사람이 확인해 주세요.", PersonCause.TEST_ROUNDS, "테스트가 3번 통과하지 못해 멈췄어요."],
  ["⚠️ 테스트가 3번 통과하지 못해 멈췄어요.", PersonCause.TEST_ROUNDS, "테스트가 3번 통과하지 못해 멈췄어요."],
  ["⚠️ 리뷰 3회 후에도 지적이 남아 자동 재작업을 멈춰요. 사람이 확인해 주세요.", PersonCause.REVIEW_ROUNDS, "리뷰에서 3번 고쳐도 고칠 점이 남아 멈췄어요."],
  ["⚠️ 리뷰에서 3번 고쳐도 고칠 점이 남아 멈췄어요.", PersonCause.REVIEW_ROUNDS, "리뷰에서 3번 고쳐도 고칠 점이 남아 멈췄어요."],
  ["⚠️ CI 가 실패했어요(build). 고치기를 2번 했으니 사람이 이어받아 주세요.", PersonCause.CI_ROUNDS, "자동 검사가 2번 고쳐도 통과하지 못해 멈췄어요."],
  ["⚠️ CI 자동 검사가 2번 고쳐도 통과하지 못해 멈췄어요.", PersonCause.CI_ROUNDS, "자동 검사가 2번 고쳐도 통과하지 못해 멈췄어요."],
  ["⚠️ 관문은 지났지만 병합하지 못했어요(405). 다시 시도하지 않아요 — 사람이 확인해 주세요.", PersonCause.MERGE_FAILED, "자동으로 병합하지 못했어요."],
  ["⚠️ 관문은 지났지만 자동으로 병합하지 못했어요.", PersonCause.MERGE_FAILED, "자동으로 병합하지 못했어요."],
  ["⚠️ 테스터가 통과/실패를 판정하지 못했어요 (판정: BLOCKED). 사람이 확인해 주세요.", PersonCause.TEST_UNKNOWN, "테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요."],
  ["⚠️ 테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요.", PersonCause.TEST_UNKNOWN, "테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요."],
  ["⚠️ 리뷰어가 판정을 내지 못했어요. 엔진 실패이거나 계약 형식 이탈입니다. 사람이 확인해 주세요.", PersonCause.REVIEW_UNKNOWN, "리뷰어가 통과인지 판단하지 못했어요."],
  ["⚠️ 리뷰어가 통과인지 판단하지 못했어요.", PersonCause.REVIEW_UNKNOWN, "리뷰어가 통과인지 판단하지 못했어요."],
  ["⚠️ 테스트가 통과하지 못했어요.", PersonCause.TEST_BY_PERSON, "직접 올린 변경이 테스트를 통과하지 못했어요."],
  ["⚠️ 설정(.github/claude.yml)에 CLAUDE_TEST_COMMAND 가 없어 테스트하지 못했어요. 타입 검사와 테스트 명령을 적어 주세요.", PersonCause.SETTINGS_MISSING, "테스트 설정이 비어 있어 테스트하지 못했어요."],
  ["⚠️ 테스트 설정이 비어 있어 테스트하지 못했어요.", PersonCause.SETTINGS_MISSING, "테스트 설정이 비어 있어 테스트하지 못했어요."],
  ["⚠️ 일꾼이 설정 파일을 고쳐 push 하지 않았어요: .github/claude.yml", PersonCause.FORBIDDEN_FILES, "손대면 안 되는 파일을 고치려 해서 멈췄어요."],
  ["⚠️ 테스터가 테스트 경로(tests/*) 밖의 파일을 고쳐 push 하지 않았어요: src/a.ts", PersonCause.FORBIDDEN_FILES, "손대면 안 되는 파일을 고치려 해서 멈췄어요."],
  ["⚠️ 일꾼이 고치면 안 되는 파일을 고쳐서 올리지 않았어요.", PersonCause.FORBIDDEN_FILES, "손대면 안 되는 파일을 고치려 해서 멈췄어요."],
  ["⚠️ 테스터가 고치면 안 되는 파일을 고쳐서 올리지 않았어요.", PersonCause.FORBIDDEN_FILES, "손대면 안 되는 파일을 고치려 해서 멈췄어요."],
  ["⚠️ 테스터(claude-test.yml)를 띄우지 못했어요. 테스트 없이 리뷰로 넘기지 않아요. Actions 탭에서 직접 띄워 주세요.", PersonCause.NEXT_FAILED, "다음 단계를 시작하지 못해 멈췄어요."],
  ["⚠️ 테스트는 통과했지만 리뷰어를 띄우지 못했어요. Actions 탭에서 claude-review.yml 를 직접 띄워 주세요.", PersonCause.NEXT_FAILED, "다음 단계를 시작하지 못해 멈췄어요."],
  ["⚠️ 지적이 있지만 일꾼을 띄우지 못했어요. 사람이 확인해 주세요.", PersonCause.NEXT_FAILED, "다음 단계를 시작하지 못해 멈췄어요."],
  ["⚠️ 일꾼이 테스트를 시작하지 못해 멈췄어요.", PersonCause.NEXT_FAILED, "다음 단계를 시작하지 못해 멈췄어요."],
  ["⚠️ 테스트는 통과했지만 리뷰를 시작하지 못했어요.", PersonCause.NEXT_FAILED, "다음 단계를 시작하지 못해 멈췄어요."],
  ["⚠️ 테스트가 통과하지 못했는데 일꾼을 다시 시작하지 못했어요.", PersonCause.NEXT_FAILED, "다음 단계를 시작하지 못해 멈췄어요."],
  ["⚠️ 리뷰에서 고칠 점이 나왔는데 일꾼을 다시 시작하지 못했어요.", PersonCause.NEXT_FAILED, "다음 단계를 시작하지 못해 멈췄어요."],
  ["⚠️ 작업이 끝까지 가지 못했어요 (잡 상태: failure).", PersonCause.WORK_FAILED, "일꾼의 작업이 도중에 끊겼어요."],
  ["⚠️ 작업이 끝까지 가지 못했어요.", PersonCause.WORK_FAILED, "일꾼의 작업이 도중에 끊겼어요."],
  ["⚠️ 리뷰가 끝까지 가지 못했어요 (잡 상태: cancelled). 사람이 확인해 주세요.", PersonCause.CHECK_FAILED, "테스트나 리뷰가 도중에 끊겼어요."],
  ["⚠️ 테스트가 끝까지 가지 못했어요.", PersonCause.CHECK_FAILED, "테스트나 리뷰가 도중에 끊겼어요."],
  ["⚠️ 대상 브랜치(main)를 받지 못해 변경을 비교하지 못했어요. 다시 실행해 주세요.", PersonCause.CHECK_FAILED, "테스트나 리뷰가 도중에 끊겼어요."],
  ["⚠️ 바뀐 내용을 비교하지 못해 멈췄어요.", PersonCause.CHECK_FAILED, "테스트나 리뷰가 도중에 끊겼어요."],
  ["⚠️ 테스터가 쓴 테스트를 push 하지 못했어요. 사람이 확인해 주세요.", PersonCause.CHECK_FAILED, "테스트나 리뷰가 도중에 끊겼어요."],
  ["⚠️ 테스터가 쓴 테스트를 올리지 못해 멈췄어요.", PersonCause.CHECK_FAILED, "테스트나 리뷰가 도중에 끊겼어요."],
];

test.each(STOP_CASES)("멈춤 코멘트 「%s」 는 까닭 %s 로 읽는다", (line: string, cause: PersonCause, what: string) => {
  const guide = guideOfStopComment(`${line}\n\n- **왜**: 자세한 까닭\n- 로그: https://example.invalid/run`);
  expect(guide?.cause).toBe(cause);
  expect(guide?.what).toBe(what);
});

test("모르는 멈춤 문구는 까닭을 가리지 않는다", () => {
  expect(guideOfStopComment("⚠️ 처음 보는 문구예요.")).toBeNull();
});

test("이슈 화면은 마지막 멈춤 코멘트로 까닭을 좁히고 그 코멘트를 이유로 돌려준다", () => {
  const stop: Comment = comment("⚠️ 테스터가 통과/실패를 판정하지 못했어요 (판정: BLOCKED). 사람이 확인해 주세요.\n로그: x", "2026-01-01T03:00:00Z");
  const detail = personGuideOfDetail(HALTED, [comment("🤖 Claude 실행 결과 (노드: code):", "2026-01-01T01:00:00Z"), stop]);
  expect(detail?.guide.cause).toBe(PersonCause.TEST_UNKNOWN);
  expect(actionsOf(detail?.guide)).toEqual([PersonAction.MERGE, PersonAction.COMMENT, PersonAction.RERUN]);
  expect(detail?.why).toBe(stop);
});

test("실행 결과보다 먼저 남은 멈춤 코멘트는 지난 일이라 이유로 쓰지 않는다", () => {
  const detail = personGuideOfDetail(HALTED, [
    comment("⚠️ 테스트가 3회 실패해 자동 재작업을 멈춰요.", "2026-01-01T01:00:00Z"),
    comment("🤖 Claude 실행 결과 (노드: fix):", "2026-01-01T02:00:00Z"),
  ]);
  expect(detail).toEqual({ guide: personGuide(HALTED), why: null, reason: null });
});

test("PR 없이 멈춘 이슈는 질문, 실패, 바꾼 것 없음을 마지막 코멘트로 가린다", () => {
  const question: Comment = comment("❓ 착수 전에 확인할게요. 무엇을 만들면 끝인지(완료 기준)가 없어 착수하지 않았어요.");
  expect(personGuideOfDetail(NOT_STARTED, [question])).toMatchObject({
    guide: { cause: PersonCause.QUESTION, what: "무엇을 만들면 끝인지 적혀 있지 않아 시작하지 않았어요." }, why: question,
  });
  const failed: Comment = comment("⚠️ 작업이 끝까지 가지 못했어요.\n\n- **왜**: 실행이 도중에 끊겼어요(잡 상태: failure).");
  expect(personGuideOfDetail(NOT_STARTED, [question, failed])).toMatchObject({ guide: { cause: PersonCause.WORK_FAILED }, why: failed });
  expect(personGuideOfDetail(NOT_STARTED, [comment("🤖 Claude 실행 결과 (노드: code):")])).toMatchObject({
    guide: { cause: PersonCause.NO_CHANGE, what: "일꾼이 바꾼 것 없이 끝냈어요." }, why: null,
  });
  expect(personGuideOfDetail(NOT_STARTED, [])).toEqual({ guide: personGuide(NOT_STARTED), why: null, reason: null });
});

test("병합 대기에는 이유 코멘트가 없고, 한도 대기는 다시 도는 때가 적힌 코멘트를 이유로 준다", () => {
  const limit: Comment = comment("⏸ 사용량 한도에 걸려 멈췄어요. 12/25 10:00 뒤 이 실행을 다시 돌려요.");
  expect(personGuideOfDetail(MERGE, [limit])).toEqual({ guide: personGuide(MERGE), why: null, reason: null });
  expect(personGuideOfDetail(LIMITED, [limit])?.why).toBe(limit);
  expect(personGuideOfDetail({ progress: Progress.WAITING, stage: Stage.REVIEW }, [limit])).toBeNull();
});

test("답은 이미 있는 화면으로 간다", () => {
  expect(pathOfPersonAction(PersonAction.MERGE, 31)).toBe("/issues/31/pr");
  expect(pathOfPersonAction(PersonAction.COMMENT, 31)).toBe("/issues/31/overview");
  expect(pathOfPersonAction(PersonAction.RERUN, 31)).toBe("/issues/31/overview");
  expect(pathOfPersonAction(PersonAction.EDIT, 31)).toBe("/issues/31/edit");
  expect(pathOfPersonAction(PersonAction.CLOSE, 31)).toBe("/issues");
  expect(pathOfPersonAction(PersonAction.LOGS, 31)).toBe("/logs");
  expect(pathOfPersonAction(PersonAction.SETTINGS, 31)).toBe("/tests/settings");
});
