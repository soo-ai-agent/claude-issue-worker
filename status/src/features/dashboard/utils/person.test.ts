import type { PersonGuide } from "@/features/dashboard/utils/person-guide-text";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { expect, test } from "vitest";

import { findPersonActionPath, findPersonGuide, findGuideWithReason } from "./person";
import { PersonAction, findStopGuide } from "./person-guide-text";
import { makeStageSentence } from "./stage";
import { Stage, type StageState, PersonCause, Progress } from "@/features/dashboard/types";
import type { Comment } from "@/types/github";
import type { PersonComments } from "@/types/shared";

function comment(body: string, createdAt: string = "2026-01-01T00:00:00Z"): Comment {
  return { body, created_at: createdAt, author_association: "NONE", user: { login: "github-actions[bot]" } } as Comment;
}

function reply(body: string, createdAt: string): Comment {
  return { body, created_at: createdAt, author_association: "OWNER", user: { login: "soo" } } as Comment;
}

function onIssue(comments: Comment[]): PersonComments {
  return { comments, pullRequestComments: [] };
}

function person(cause: PersonCause): StageState {
  return { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause };
}

const HALTED: StageState = person(PersonCause.HALTED);
const NOT_STARTED: StageState = person(PersonCause.NOT_STARTED);
const MERGE: StageState = { progress: Progress.WAITING, stage: Stage.MERGE };
const LIMITED: StageState = { progress: Progress.LIMITED, stage: Stage.WORK };

test("라벨만 아는 화면은 까닭마다 무슨 일, 할 일, 버튼을 같은 표에서 받는다", (): void => {
  expect(findPersonGuide(HALTED)).toMatchObject({
    whatHappened: "자동 작업이 멈췄어요.",
    steps: ["멈춘 이유를 읽어요.", "이슈에 코멘트로 어떻게 할지 알려 줘요. 그러면 일꾼이 다시 시작해요."],
    actions: [PersonAction.REASON, PersonAction.COMMENT],
  });
  expect(findPersonGuide(person(PersonCause.WORKING_TOO_LONG))).toMatchObject({
    whatHappened: "작업이 2시간 넘게 끝나지 않았어요.",
    actions: [PersonAction.LOGS, PersonAction.COMMENT],
  });
  expect(findPersonGuide(NOT_STARTED)?.whatHappened).toBe("일꾼이 일을 이어 가지 못하고 있어요.");
  expect(findPersonGuide(MERGE)).toMatchObject({
    whatHappened: "모든 확인을 통과했어요. 병합만 남았어요.",
    steps: ["PR 에서 바뀐 내용을 봐요.", "괜찮으면 병합해요."],
    actions: [PersonAction.MERGE],
  });
  expect(findPersonGuide(LIMITED)).toMatchObject({
    whatHappened: "사용량 한도에 걸려 쉬고 있어요.",
    steps: ["할 일은 없어요. 한도가 풀리면 스스로 이어서 해요."],
    actions: [],
  });
});

test("사람이 할 일이 없는 상태에는 안내가 없다", (): void => {
  expect(findPersonGuide({ progress: Progress.WAITING, stage: Stage.TEST })).toBeNull();
  expect(findPersonGuide({ progress: Progress.RUNNING, stage: Stage.MERGE, since: "" })).toBeNull();
});

test("문장에는 괄호 덧말과 라벨 이름이 없고, 할 일은 세 단계를 넘지 않는다", (): void => {
  for (const cause of Object.values(PersonCause)) {
    const guide: PersonGuide | null = findPersonGuide(person(cause));
    expect(guide?.whatHappened).not.toMatch(/[()]|claude-/);
    expect(guide?.steps.length).toBeGreaterThan(0);
    expect(guide?.steps.length).toBeLessThanOrEqual(3);
  }
});

test("목록, 「지금」 줄, 이슈 머리의 한 문장은 표의 「무슨 일」과 같은 말이다", (): void => {
  expect(makeStageSentence(HALTED)).toBe("자동 작업이 멈췄어요.");
  expect(makeStageSentence(MERGE)).toBe("모든 확인을 통과했어요. 병합만 남았어요.");
  expect(makeStageSentence(LIMITED)).toBe("사용량 한도에 걸려 쉬고 있어요.");
});

const STOP_CASES: [string, PersonCause, string][] = [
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
  [
    "⚠️ 설정(.github/claude.yml)에 CLAUDE_TEST_COMMAND 가 없어 테스트하지 못했어요. 타입 검사와 테스트 명령을 적어 주세요.",
    PersonCause.SETTINGS_MISSING,
    "테스트 설정이 비어 있어 테스트하지 못했어요.",
  ],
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

test.each(STOP_CASES)("멈춤 코멘트 「%s」 는 까닭 %s 로 읽는다", (line: string, cause: PersonCause, what: string): void => {
  const guide: PersonGuide | null = findStopGuide(`${line}\n\n- **왜**: 자세한 까닭\n- 로그: https://example.invalid/run`);
  expect(guide?.cause).toBe(cause);
  expect(guide?.whatHappened).toBe(what);
});

test("모르는 멈춤 문구는 까닭을 가리지 않는다", (): void => {
  expect(findStopGuide("⚠️ 처음 보는 문구예요.")).toBeNull();
});

test("이슈 화면은 마지막 멈춤 코멘트로 까닭을 좁히고 그 코멘트를 이유로 돌려준다", (): void => {
  const stop: Comment = comment("⚠️ 테스터가 통과/실패를 판정하지 못했어요 (판정: BLOCKED). 사람이 확인해 주세요.\n로그: x", "2026-01-01T03:00:00Z");
  const detail: PersonGuideWithReason | null = findGuideWithReason(HALTED, onIssue([comment("🤖 Claude 실행 결과 (노드: code):", "2026-01-01T01:00:00Z"), stop]));
  expect(detail?.guide.cause).toBe(PersonCause.TEST_UNKNOWN);
  expect(detail?.guide.actions).toEqual([PersonAction.TEST, PersonAction.MERGE, PersonAction.COMMENT, PersonAction.RERUN]);
  expect(detail?.reasonComment).toBe(stop);
});

test("실행 결과보다 먼저 남은 멈춤 코멘트는 지난 일이라 이유로 쓰지 않는다", (): void => {
  const detail: PersonGuideWithReason | null = findGuideWithReason(
    HALTED,
    onIssue([comment("⚠️ 테스트가 3회 실패해 자동 재작업을 멈춰요.", "2026-01-01T01:00:00Z"), comment("🤖 Claude 실행 결과 (노드: fix):", "2026-01-01T02:00:00Z")]),
  );
  expect(detail).toEqual({ guide: findPersonGuide(HALTED), reasonComment: null, reason: null });
});

test("PR 없이 멈춘 이슈는 질문, 실패, 바꾼 것 없음을 마지막 코멘트로 가린다", (): void => {
  const question: Comment = comment("❓ 착수 전에 확인할게요. 무엇을 만들면 끝인지(완료 기준)가 없어 착수하지 않았어요.");
  expect(findGuideWithReason(NOT_STARTED, onIssue([question]))).toMatchObject({
    guide: {
      cause: PersonCause.QUESTION,
      whatHappened: "무엇을 만들면 끝인지 적혀 있지 않아 시작하지 않았어요.",
      steps: ["코멘트로 할 일과 완료 기준을 적어요. 그러면 시작해요."],
    },
    reasonComment: null,
  });
  const failed: Comment = comment("⚠️ 작업이 끝까지 가지 못했어요.\n\n- **왜**: 실행이 도중에 끊겼어요(잡 상태: failure).");
  expect(findGuideWithReason(NOT_STARTED, onIssue([question, failed]))).toMatchObject({
    guide: { cause: PersonCause.WORK_FAILED },
    reasonComment: failed,
  });
  expect(findGuideWithReason(NOT_STARTED, onIssue([comment("🤖 Claude 실행 결과 (노드: code):")]))).toMatchObject({
    guide: { cause: PersonCause.NO_CHANGE, whatHappened: "일꾼이 바꾼 것 없이 끝냈어요." },
    reasonComment: null,
  });
  expect(findGuideWithReason(NOT_STARTED, onIssue([]))).toEqual({
    guide: findPersonGuide(NOT_STARTED),
    reasonComment: null,
    reason: null,
  });
});

test("병합 대기에는 이유 코멘트가 없고, 한도 대기는 다시 도는 때가 적힌 코멘트를 이유로 준다", (): void => {
  const limit: Comment = comment("⏸ 사용량 한도에 걸려 멈췄어요. 12/25 10:00 뒤 이 실행을 다시 돌려요.");
  expect(findGuideWithReason(MERGE, onIssue([limit]))).toEqual({
    guide: findPersonGuide(MERGE),
    reasonComment: null,
    reason: null,
  });
  expect(findGuideWithReason(LIMITED, onIssue([limit]))?.reasonComment).toBe(limit);
  expect(findGuideWithReason({ progress: Progress.WAITING, stage: Stage.REVIEW }, onIssue([limit]))).toBeNull();
});

test("멈춘 뒤 이슈에 사람이 답을 남겼으면 할 일 없이 기다린다고 알린다", (): void => {
  const stop: Comment = comment("⚠️ 테스트가 3번 통과하지 못해 멈췄어요.", "2026-01-01T02:00:00Z");
  const answer: Comment = reply("2번 할 일은 빼 주세요", "2026-01-01T03:00:00Z");
  const replied: PersonGuideWithReason | null = findGuideWithReason(HALTED, { comments: [answer], pullRequestComments: [stop] });
  expect(replied).toEqual({
    guide: {
      cause: PersonCause.REPLIED,
      whatHappened: "답을 남겼어요. 일꾼이 다시 시작하기를 기다려요.",
      steps: ["할 일은 없어요. 일꾼이 다른 이슈를 작업 중이면 그 일이 끝난 뒤에 시작해요."],
      actions: [],
    },
    reasonComment: null,
    reason: null,
  });
});

test("사람의 답은 엔진의 표식으로 시작해도 멈춘 까닭이 아니라 답으로 읽는다", (): void => {
  const stop: Comment = comment("⚠️ 테스트가 3번 통과하지 못해 멈췄어요.", "2026-01-01T02:00:00Z");
  const answer: Comment = reply("⚠️ 2번 할 일은 빼 주세요", "2026-01-01T03:00:00Z");
  expect(findGuideWithReason(HALTED, onIssue([stop, answer]))?.guide.cause).toBe(PersonCause.REPLIED);
});

test("저장소를 고칠 수 없는 사람이 단 글은 엔진이 읽지 않으므로 답으로 세지 않는다", (): void => {
  const stop: Comment = comment("⚠️ 테스트가 3번 통과하지 못해 멈췄어요.", "2026-01-01T02:00:00Z");
  const outsiderReply = {
    ...reply("저도 같은 문제가 있어요", "2026-01-01T03:00:00Z"),
    author_association: "NONE",
  };
  const guide: PersonGuide | undefined = findGuideWithReason(HALTED, onIssue([stop, outsiderReply]))?.guide;
  expect(guide?.cause).toBe(PersonCause.TEST_ROUNDS);
  expect(guide?.actions).toEqual([PersonAction.TEST, PersonAction.COMMENT]);
});

test("PR 에 단 글과 멈추기 전에 남긴 글은 답으로 세지 않는다", (): void => {
  const stop: Comment = comment("⚠️ 테스트가 3번 통과하지 못해 멈췄어요.", "2026-01-01T02:00:00Z");
  const onPullRequest: PersonGuideWithReason | null = findGuideWithReason(HALTED, {
    comments: [stop],
    pullRequestComments: [reply("2번 할 일은 빼 주세요", "2026-01-01T03:00:00Z")],
  });
  expect(onPullRequest?.guide.cause).toBe(PersonCause.TEST_ROUNDS);
  const beforeStop: PersonGuideWithReason | null = findGuideWithReason(HALTED, onIssue([reply("2번 할 일은 빼 주세요", "2026-01-01T01:00:00Z"), stop]));
  expect(beforeStop?.guide.cause).toBe(PersonCause.TEST_ROUNDS);
});

test("버튼은 이미 있는 화면으로 가고, 다시 돌리기는 가는 곳 없이 버튼으로 그린다", (): void => {
  expect(findPersonActionPath(PersonAction.REASON, 31)).toBe("/issues/31/overview");
  expect(findPersonActionPath(PersonAction.MERGE, 31)).toBe("/issues/31/pr");
  expect(findPersonActionPath(PersonAction.TEST, 31)).toBe("/issues/31/test");
  expect(findPersonActionPath(PersonAction.LOGS, 31)).toBe("/logs?target=issue%2331");
  expect(findPersonActionPath(PersonAction.SETTINGS, 31)).toBe("/tests/settings");
  expect(findPersonActionPath(PersonAction.RERUN, 31)).toBeNull();
});
