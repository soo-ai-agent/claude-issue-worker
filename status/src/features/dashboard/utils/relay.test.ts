import type { RelayLine } from "@/features/dashboard/utils/relay-card";
import { expect, test } from "vitest";

import { type RelayRound, type RelaySource, makeRelayRounds, findCardRun } from "./relay";
import { type RelayCard, RelayStatus } from "./relay-card";
import { Stage } from "@/features/dashboard/types/stage";
import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { WorkflowRun } from "@/types/github/workflow-run";

function createCommit(sha: string, message: string, date: string): Commit {
  return {
    sha,
    html_url: `https://example.invalid/${sha}`,
    commit: { message, committer: { date } },
  };
}

function createComment(body: string, createdAt: string): Comment {
  return {
    id: 1,
    body,
    created_at: createdAt,
    updated_at: createdAt,
    html_url: `https://example.invalid/${createdAt}`,
    issue_url: "https://example.invalid/issues/10",
    author_association: "OWNER",
  };
}

function createSource(overrides: Partial<RelaySource>): RelaySource {
  return {
    comments: [],
    commits: [],
    testRuns: [],
    running: null,
    workingLabelTime: null,
    prLabels: [],
    issueLabels: [],
    isMerged: false,
    isClosed: false,
    ...overrides,
  };
}

function summary(rounds: readonly RelayRound[]): string[][] {
  return rounds.map((round: RelayRound): string[] => round.cards.map((card: RelayCard): string => `${card.role}:${card.status}`));
}

function texts(card: RelayCard): string[] {
  return card.doneLines.map((line: RelayLine): string => line.text);
}

const REVIEW_FAILED: string = "## 🔍 Claude 코드 리뷰 — ❌ 수정 필요 (1/3)\n\n## 지적\n\n1. `a.ts:1` 문제\n2. `b.ts:2` 문제\n\n## 확인하지 못한 것\n\n- 없음";

test("착수한 적이 없으면 빈 목록이다", (): void => {
  expect(makeRelayRounds(createSource({ comments: [createComment("사람 코멘트", "2026-01-01T00:00:00Z")] }))).toEqual([]);
});

test("리뷰 수정 요청으로 회차가 나뉘고 두 번째 회차는 CI 통과와 병합 대기로 끝난다", (): void => {
  const rounds: RelayRound[] = makeRelayRounds(
    createSource({
      comments: [
        createComment("🤖 착수했어요", "2026-01-01T00:00:00Z"),
        createComment("🤖 Claude 실행 결과 (노드: code):\n\n보고", "2026-01-01T01:30:00Z"),
        createComment("## 🧪 Claude 테스트 — ✅ 통과\n\n## 테스트 명령\n\n`npm test` 종료 코드 0.", "2026-01-01T02:00:00Z"),
        createComment(REVIEW_FAILED, "2026-01-01T03:00:00Z"),
        createComment("## 🧪 Claude 테스트 — ✅ 통과", "2026-01-01T05:00:00Z"),
        createComment("## 🔍 Claude 코드 리뷰 — ✅ 통과 (2/3)\n\n## 지적\n\n없음", "2026-01-01T06:00:00Z"),
        createComment("## 🚦 병합 관문 (observe)\n\n- ✅ 하나\n- ❌ 둘\n\n걸린 항목이 있어 병합는 사람이 해요.", "2026-01-01T07:00:00Z"),
      ],
      commits: [createCommit("a", "feat: 첫째", "2026-01-01T01:00:00Z"), createCommit("b", "fix: 지적 고침", "2026-01-01T04:00:00Z")],
      prLabels: ["claude-passed"],
    }),
  );
  expect(summary(rounds)).toEqual([
    ["queue:done", "work:done", "test:passed", "review:changes"],
    ["work:done", "test:passed", "review:passed", "ci:passed", "person:waiting"],
  ]);
  expect(rounds[0].cards[1].nextStepText).toBe("마침 → 테스터에게");
  expect(texts(rounds[0].cards[2])).toEqual(["결과 ✅ 통과", "종료 코드 0"]);
  expect(texts(rounds[0].cards[3])).toEqual(["판정 ❌ 수정 필요 (1/3)", "지적 2개"]);
  expect(rounds[0].cards[3].nextStepText).toBe("수정 요청 → 일꾼에게 다시 고치기");
  expect(texts(rounds[1].cards[3])).toEqual(["CI 통과", "병합 관문 1/2 지남"]);
});

test("테스트가 없으면 건너뜀, 멈춤 코멘트는 앞 회차 카드를 멈춤으로 바꾼다", (): void => {
  const rounds: RelayRound[] = makeRelayRounds(
    createSource({
      comments: [
        createComment("🤖 착수했어요", "2026-01-01T00:00:00Z"),
        createComment(REVIEW_FAILED.replace("(1/3)", "(3/3)"), "2026-01-01T03:00:00Z"),
        createComment("⚠️ 리뷰 3회 후에도 지적이 남아 자동 재작업을 멈춰요.", "2026-01-01T03:01:00Z"),
      ],
      commits: [createCommit("a", "feat: 첫째", "2026-01-01T01:00:00Z")],
      prLabels: ["claude-halted"],
    }),
  );
  expect(summary(rounds)).toEqual([["queue:done", "work:done", "test:skipped", "review:halted", "person:waiting"]]);
  expect(rounds[0].cards[3].nextStepText).toBe("멈춤 → 사람 확인");
});

test("질문으로 멈춘 착수와 도는 일꾼 실행을 보여 준다", (): void => {
  expect(
    summary(
      makeRelayRounds(
        createSource({
          comments: [createComment("❓ 완료 기준이 없어요", "2026-01-01T00:00:00Z")],
        }),
      ),
    ),
  ).toEqual([["queue:halted"]]);
  const run: WorkflowRun = {
    status: "in_progress",
    run_started_at: "2026-01-01T00:05:00Z",
    html_url: "https://example.invalid/run",
  } as WorkflowRun;
  const rounds: RelayRound[] = makeRelayRounds(
    createSource({
      comments: [createComment("🤖 착수했어요", "2026-01-01T00:00:00Z")],
      running: { role: Stage.WORK, run },
    }),
  );
  expect(summary(rounds)).toEqual([["queue:done", "work:running"]]);
  expect(rounds[0].cards[1].status).toBe(RelayStatus.RUNNING);
});

const START: Comment = createComment("🤖 착수했어요", "2026-01-01T00:00:00Z");
const FIRST_COMMIT: Commit = createCommit("a", "feat: 첫째", "2026-01-01T01:00:00Z");

test("테스터가 죽으면 일꾼이 아니라 테스터 카드가 멈춘다", (): void => {
  const rounds: RelayRound[] = makeRelayRounds(
    createSource({
      comments: [START, createComment("⚠️ 테스트가 끝까지 가지 못했어요 (잡 상태: failure). 사람이 확인해 주세요.\n로그: x", "2026-01-01T02:00:00Z")],
      commits: [FIRST_COMMIT],
      prLabels: ["claude-halted"],
    }),
  );
  expect(summary(rounds)).toEqual([["queue:done", "work:done", "test:halted", "person:waiting"]]);
  expect(texts(rounds[0].cards[2])).toEqual(["테스트가 끝까지 가지 못했어요 (잡 상태: failure). 사람이 확인해 주세요."]);
});

test("CI 고치기를 다 쓰면 리뷰어가 아니라 CI 카드가 멈춘다", (): void => {
  const rounds: RelayRound[] = makeRelayRounds(
    createSource({
      comments: [
        START,
        createComment("## 🔍 Claude 코드 리뷰 — ✅ 통과 (1/3)\n\n## 지적\n\n없음", "2026-01-01T02:00:00Z"),
        createComment("⚠️ CI 가 실패했어요(build). 고치기를 2번 했으니 사람이 이어받아 주세요.", "2026-01-01T03:00:00Z"),
      ],
      commits: [FIRST_COMMIT],
      prLabels: ["claude-halted"],
    }),
  );
  expect(summary(rounds)).toEqual([["queue:done", "work:done", "test:skipped", "review:passed", "ci:halted", "person:waiting"]]);
});

test("수정 회차에 일꾼이 설정 파일을 고쳐 멈추면 그 회차의 일꾼 카드가 멈춘다", (): void => {
  const rounds: RelayRound[] = makeRelayRounds(
    createSource({
      comments: [
        START,
        createComment(REVIEW_FAILED, "2026-01-01T02:00:00Z"),
        createComment("⚠️ 일꾼이 설정 파일을 고쳐 push 하지 않았어요: .github/claude.yml\n설정 파일은 사람이 직접 고쳐 주세요.", "2026-01-01T03:00:00Z"),
        createComment("🤖 Claude 실행 결과 (노드: fix):\n\n보고", "2026-01-01T03:01:00Z"),
      ],
      commits: [FIRST_COMMIT],
      prLabels: ["claude-halted"],
    }),
  );
  expect(summary(rounds)).toEqual([
    ["queue:done", "work:done", "test:skipped", "review:changes"],
    ["work:halted", "person:waiting"],
  ]);
});

test("종료 코드는 엔진의 테스트 명령 줄에서 읽는다", (): void => {
  const body: string = "## 🧪 Claude 테스트 — ❌ 실패 (1/3)\n\n## 실행한 명령과 결과\n\n- `npm test` 종료 코드 0\n\n## 테스트 명령\n\n`npm test` 종료 코드 1. 출력의 마지막 50줄:";
  const rounds: RelayRound[] = makeRelayRounds(createSource({ comments: [START, createComment(body, "2026-01-01T02:00:00Z")] }));
  expect(texts(rounds[0].cards[1])).toEqual(["결과 ❌ 실패 (1/3)", "종료 코드 1"]);
  expect(rounds[0].cards[1].status).toBe(RelayStatus.FAILED);
});

test("사람이 push 한 변경의 테스트 실패(회차 표시 없음)는 사람에게 넘긴다", (): void => {
  const rounds: RelayRound[] = makeRelayRounds(
    createSource({
      comments: [START, createComment("## 🧪 Claude 테스트 — ❌ 실패\n\n보고", "2026-01-01T02:00:00Z")],
    }),
  );
  expect(rounds[0].cards[1].status).toBe(RelayStatus.HALTED);
  expect(rounds[0].cards[1].nextStepText).toBe("멈춤 → 사람 확인");
});

test("CI 실패 수는 로그 절이 아니라 검사 목록 줄로 센다", (): void => {
  const body: string = "## 🛠 CI 실패 (1/2)\n\nPR 의 CI 가 실패했어요. 아래 실패만 고쳐 주세요.\n\n- build: https://x/1\n- lint: https://x/2\n- ext: \n\n### build 로그 끝\n\n````text\n- a: b\n````";
  const rounds: RelayRound[] = makeRelayRounds(createSource({ comments: [START, createComment(body, "2026-01-01T02:00:00Z")] }));
  expect(texts(rounds[0].cards[1])).toEqual(["실패한 검사 3개"]);
});

test("사용량 한도에 걸리면 마지막 카드가 기다림이 되고 병합 커밋은 세지 않는다", (): void => {
  const rounds: RelayRound[] = makeRelayRounds(
    createSource({
      comments: [START],
      commits: [FIRST_COMMIT, createCommit("m", "Merge remote-tracking branch 'origin/main'", "2026-01-01T01:10:00Z")],
      issueLabels: ["claude-limit"],
    }),
  );
  expect(summary(rounds)).toEqual([["queue:done", "work:waiting"]]);
  expect(texts(rounds[0].cards[1])).toEqual(["커밋 1개", "feat: 첫째", "사용량 한도에 걸렸어요"]);
  expect(rounds[0].cards[1].nextStepText).toBe("한도가 풀리면 다시 돌아요");
});

test("코멘트에 실행 표시가 없으면 카드 시각 바로 앞에 시작한 같은 역할의 실행과 짝지어요", (): void => {
  const run = (id: number, file: string, startedAt: string): WorkflowRun => ({ id, path: `.github/workflows/${file}`, run_started_at: startedAt }) as WorkflowRun;
  const runs: WorkflowRun[] = [run(1, "claude-work.yml", "2026-01-01T00:00:00Z"), run(2, "claude-review.yml", "2026-01-01T00:02:00Z"), run(3, "claude-work.yml", "2026-01-01T00:05:00Z")];
  expect(findCardRun(runs, Stage.WORK, "2026-01-01T00:04:00Z")?.id).toBe(1);
  expect(findCardRun(runs, Stage.WORK, "2026-01-01T00:09:00Z")?.id).toBe(3);
  expect(findCardRun(runs, Stage.REVIEW, "2026-01-01T00:01:00Z")).toBeNull();
  expect(findCardRun(runs, Stage.WORK, null)).toBeNull();
});

test("닫힌 이슈는 한도 라벨이 남아 있어도 끝난 것으로 본다", (): void => {
  const comments: Comment[] = [createComment("🤖 착수했어요", "2026-01-01T00:00:00Z")];
  const limited: RelayRound[] = makeRelayRounds(createSource({ comments, issueLabels: ["claude-limit"] }));
  const closed: RelayRound[] = makeRelayRounds(createSource({ comments, issueLabels: ["claude-limit"], isClosed: true }));
  expect(limited[0].cards.at(-1)?.nextStepText).toBe("한도가 풀리면 다시 돌아요");
  expect(closed[0].cards.at(-1)?.nextStepText).toBe("끝");
});

test("멈춘 뒤 다시 착수했으면 지난 멈춤을 카드에 남기지 않는다", (): void => {
  const stop: Comment = createComment("⚠️ 작업이 끝까지 가지 못했어요.", "2026-01-01T02:00:00Z");
  const answer: Comment = createComment("다시 해 주세요", "2026-01-01T03:00:00Z");
  const restart: Comment = createComment("🤖 착수했어요", "2026-01-01T04:00:00Z");
  const run: WorkflowRun = { status: "in_progress", run_started_at: "2026-01-01T04:01:00Z" } as WorkflowRun;
  const workingAgain: RelaySource = createSource({
    comments: [START, stop, answer, restart],
    running: { role: Stage.WORK, run },
    prLabels: ["claude-halted"],
  });
  expect(summary(makeRelayRounds(workingAgain))).toEqual([["queue:done", "work:running"]]);

  const finished: RelaySource = createSource({
    comments: [
      ...workingAgain.comments,
      createComment("🤖 Claude 실행 결과 (노드: code):", "2026-01-01T05:00:00Z"),
      createComment("## 🧪 Claude 테스트 — ✅ 통과", "2026-01-01T06:00:00Z"),
      createComment("## 🔍 Claude 코드 리뷰 — ✅ 통과 (1/3)", "2026-01-01T07:00:00Z"),
    ],
  });
  expect(summary(makeRelayRounds(finished))).toEqual([["queue:done", "work:done", "test:passed", "review:passed"]]);
});
