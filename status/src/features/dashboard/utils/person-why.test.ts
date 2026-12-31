import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import type { PersonReason } from "@/features/dashboard/utils/person-why";
import { expect, test } from "vitest";

import { findGuideWithReason } from "./person";
import { findPersonReason, findStopReason } from "./person-why";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import type { Comment } from "@/types/github/comment";
import type { PersonComments } from "@/types/person-comments";

function onIssue(comments: Comment[]): PersonComments {
  return { comments, pullRequestComments: [] };
}

let minute: number = 0;
function comment(body: string): Comment {
  minute += 1;
  return {
    body,
    created_at: `2026-12-24T08:${String(minute).padStart(2, "0")}:00Z`,
  } as Comment;
}

const HALTED: StageState = {
  progress: Progress.NEEDS_PERSON,
  stage: Stage.PERSON,
  cause: PersonCause.HALTED,
};
const NOT_STARTED: StageState = {
  progress: Progress.NEEDS_PERSON,
  stage: Stage.PERSON,
  cause: PersonCause.NOT_STARTED,
};

const WORK_REPORT: Comment = comment("🤖 Claude 실행 결과 (노드: code):");
const TEST_REPORT: Comment = comment(`## 🧪 Claude 테스트 — ⚠️ 실행 불가


## 완료 기준별 결과

완료 기준 4개 중 3개 통과했어요. 남은 1개(빌드)는 실행 승인을 받지 못해 확인하지 못했고, 사람이 이어서 확인해야 해요.

| 완료 기준 | 결과 | 어떻게 확인했나 |
|---|---|---|
| \`cd ui && npm ci && npm run build\`가 성공한다. | ➖ 자동으로 확인 못 함 | 화면용 설치는 성공했지만, 배포용 빌드는 실행 승인이 없어 돌리지 못했어요. |
| 루트에서 \`npm test\`가 기존과 같이 통과한다. | ✅ 통과 | 맨 위 폴더에서 테스트를 돌려 28개가 모두 통과하는지 확인했어요. |

## 쓴 테스트

새로 쓴 테스트는 없어요.

| 테스트 이름 | 하는 일 |
|---|---|
| \`장바구니 화면에 제목과 합계가 보인다\` | 장바구니 화면을 연다 → 제목이 보이는지 본다 |

## 실행한 명령과 결과

- \`npm --prefix ui run build\`: 실행 승인이 필요해 돌리지 못했어요.

## 실패 원인

없음
## 테스트 명령

\`npm test\` 종료 코드 0.`);
const OLD_STOP: Comment = comment("⚠️ 테스터가 통과/실패를 판정하지 못했어요 (판정: BLOCKED). 사람이 확인해 주세요.\n로그: https://github.invalid/runs/1");

test("예전 형식의 멈춤 코멘트는 테스터 보고에서 확인하지 못한 것을 찾아 까닭으로 보여 준다", (): void => {
  const detail: PersonGuideWithReason | null = findGuideWithReason(HALTED, onIssue([WORK_REPORT, TEST_REPORT, OLD_STOP]));
  expect(detail?.guide.whatHappened).toBe("테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요.");
  expect(detail?.reason).toEqual({
    text: "완료 기준 4개 중 3개 통과했어요. 남은 1개(빌드)는 실행 승인을 받지 못해 확인하지 못했고, 사람이 이어서 확인해야 해요.",
    itemsTitle: "확인하지 못한 것",
    items: ["`cd ui && npm ci && npm run build`가 성공한다. — 화면용 설치는 성공했지만, 배포용 빌드는 실행 승인이 없어 돌리지 못했어요."],
    moreCount: 0,
    tab: "test",
  });
});

test("새 형식은 멈춤 코멘트의 「왜」에 적힌 까닭을 쓰고, 근거는 보고에서 찾는다", (): void => {
  const stop: Comment = comment(
    [
      "⚠️ 테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요.",
      "",
      "- **왜**: 완료 기준 4개 중 3개는 통과했어요. 화면 쪽 빌드는 실행 권한이 없어 돌리지 못했어요.",
      "- **사람이 할 일**: 못 한 확인을 직접 해 보고, 괜찮으면 PR 을 병합해 주세요.",
    ].join("\n"),
  );
  const reason: PersonReason | null = findPersonReason(PersonCause.TEST_UNKNOWN, stop, [TEST_REPORT, stop]);
  expect(reason?.text).toBe("완료 기준 4개 중 3개는 통과했어요. 화면 쪽 빌드는 실행 권한이 없어 돌리지 못했어요.");
  expect(reason?.items).toHaveLength(1);
});

test("「왜」 줄에서 다른 곳을 가리키는 문장과 판정 낱말은 뺀다", (): void => {
  expect(findStopReason("⚠️ 테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요.\n\n- **왜**: 테스터가 일부를 확인하지 못했어요(판정: BLOCKED). 무엇을 못 했는지는 바로 위 테스트 결과에 있어요.")).toBe(
    "테스터가 일부를 확인하지 못했어요.",
  );
  expect(findStopReason("⚠️ 처음 보는 문구예요.\n\n- **왜**: 남은 문제는 바로 위 결과에 있어요.")).toBeNull();
  expect(findStopReason(OLD_STOP.body)).toBeNull();
});

test("테스트가 여러 번 통과하지 못했으면 통과하지 못한 완료 기준을, 표에 없으면 실패 원인을 보여 준다", (): void => {
  const stop: Comment = comment("⚠️ 테스트가 3번 통과하지 못해 멈췄어요.\n\n- **왜**: 일꾼이 여러 번 고쳤지만 아직 풀리지 않았어요. 남은 문제는 바로 위 결과에 있어요.");
  const failed: Comment = comment(
    "## 🧪 Claude 테스트 — ❌ 실패 (3/3)\n\n## 완료 기준별 결과\n\n완료 기준 2개 중 1개 통과\n\n| 완료 기준 | 결과 | 어떻게 확인했나 |\n|---|---|---|\n| 음수 수량은 거부한다. | ❌ 실패 | -1 을 넣으면 오류를 기대했지만 합계가 나왔어요. |\n| 합계를 보여 준다. | ✅ 통과 | 확인했어요. |\n\n## 실패 원인\n\n- `src/cart.js:10` 기대 RangeError, 실제 -1000",
  );
  expect(findPersonReason(PersonCause.TEST_ROUNDS, stop, [failed, stop])).toMatchObject({
    text: "일꾼이 여러 번 고쳤지만 아직 풀리지 않았어요.",
    itemsTitle: "통과하지 못한 것",
    items: ["음수 수량은 거부한다. — -1 을 넣으면 오류를 기대했지만 합계가 나왔어요."],
    tab: "test",
  });
  const withoutTable: Comment = comment(
    "## 🧪 Claude 테스트 — ❌ 실패 (3/3)\n\n## 실패 원인\n\n- `src/cart.js:10` 기대 RangeError, 실제 -1000\n- `src/cart.js:20` 기대 0, 실제 NaN\n## 테스트 명령\n\n- 목록이 아님",
  );
  expect(findPersonReason(PersonCause.TEST_ROUNDS, stop, [withoutTable, stop])?.items).toEqual(["`src/cart.js:10` 기대 RangeError, 실제 -1000", "`src/cart.js:20` 기대 0, 실제 NaN"]);
});

test("보고의 「쓴 테스트」 표에 결과가 적혀 있으면 완료 기준 대신 실패한 테스트의 이름을 보여 준다", (): void => {
  const stop: Comment = comment("⚠️ 테스트가 3번 통과하지 못해 멈췄어요.\n\n- **왜**: 일꾼이 여러 번 고쳤지만 아직 풀리지 않았어요.");
  const failed: Comment = comment(
    [
      "## 🧪 Claude 테스트 — ❌ 실패 (3/3)",
      "",
      "## 완료 기준별 결과",
      "",
      "| 완료 기준 | 결과 | 어떻게 확인했나 |",
      "|---|---|---|",
      "| 음수 수량은 거부한다. | ❌ 실패 | -1 을 넣으면 오류를 기대했지만 합계가 나왔어요. |",
      "",
      "## 쓴 테스트",
      "",
      "| 테스트 이름 | 하는 일 | 결과 |",
      "|---|---|---|",
      "| 합계를 보여 준다 | 화면을 연다 → 합계를 본다 | ✅ 통과 |",
      "| `수량에 음수를 넣으면 오류를 낸다` | -1 을 넣는다 → 오류를 본다 | ❌ 실패 — 오류가 나와야 하는데 합계가 나왔어요 |",
      "| 수량에 0 을 넣으면 오류를 낸다 | 0 을 넣는다 → 오류를 본다 | ❌ 실패 |",
    ].join("\n"),
  );
  expect(findPersonReason(PersonCause.TEST_ROUNDS, stop, [failed, stop])).toEqual({
    text: "일꾼이 여러 번 고쳤지만 아직 풀리지 않았어요.",
    itemsTitle: "실패한 테스트",
    items: ["수량에 음수를 넣으면 오류를 낸다", "수량에 0 을 넣으면 오류를 낸다"],
    moreCount: 0,
    tab: "test",
  });
});

test("테스트 없이 실패한 완료 기준이 더 있으면 실패한 테스트 이름은 그대로 두고 남은 수로 알린다", (): void => {
  const stop: Comment = comment("⚠️ 테스트가 3번 통과하지 못해 멈췄어요.\n\n- **왜**: 아직 풀리지 않았어요.");
  const failed: Comment = comment(
    [
      "## 🧪 Claude 테스트 — ❌ 실패 (3/3)",
      "",
      "## 완료 기준별 결과",
      "",
      "| 완료 기준 | 결과 | 어떻게 확인했나 |",
      "|---|---|---|",
      "| 음수 수량은 거부한다. | ❌ 실패 | 합계가 나왔어요. |",
      "| README 에 쓰는 법을 적는다. | ❌ 실패 | 적혀 있지 않아요. |",
      "",
      "## 쓴 테스트",
      "",
      "| 테스트 이름 | 하는 일 | 결과 |",
      "|---|---|---|",
      "| 수량에 음수를 넣으면 오류를 낸다 | -1 을 넣는다 → 오류를 본다 | ❌ 실패 — 합계가 나왔어요 |",
    ].join("\n"),
  );
  expect(findPersonReason(PersonCause.TEST_ROUNDS, stop, [failed, stop])).toMatchObject({
    items: ["수량에 음수를 넣으면 오류를 낸다"],
    moreCount: 1,
  });
});

test("리뷰는 남은 고칠 점을 앞의 세 줄만 보여 주고 나머지는 수로 알린다", (): void => {
  const review: Comment = comment(
    `## 🔍 Claude 코드 리뷰 — ❌ 수정 필요 (3/3)\n\n## 지적\n\n1. \`a.ts:1\` 첫째\n2. \`a.ts:2\` 둘째\n   - 덧붙임\n3. \`a.ts:3\` ${"긴".repeat(200)}\n4. 넷째\n5. 다섯째\n\n## 확인하지 못한 것\n\n- 없음\n<!-- claude-review sha=abc -->`,
  );
  const stop: Comment = comment("⚠️ 리뷰에서 3번 고쳐도 고칠 점이 남아 멈췄어요.");
  const reason: PersonReason | null = findPersonReason(PersonCause.REVIEW_ROUNDS, stop, [review, stop]);
  expect(reason).toMatchObject({
    text: null,
    itemsTitle: "남은 고칠 점",
    moreCount: 2,
    tab: "review",
  });
  expect(reason?.items.slice(0, 2)).toEqual(["`a.ts:1` 첫째", "`a.ts:2` 둘째"]);
  expect(reason?.items[2]).toHaveLength(161);
  expect(findPersonReason(PersonCause.REVIEW_UNKNOWN, comment("⚠️ 리뷰어가 통과인지 판단하지 못했어요."), [review])).toBeNull();
});

test("검사 이름과 파일 이름은 멈춤 코멘트의 「왜」 줄에서 뽑아 목록으로 보여 준다. 예전 형식은 첫 줄에서 읽는다", (): void => {
  const ci: Comment = comment("⚠️ CI 자동 검사가 2번 고쳐도 통과하지 못해 멈췄어요.\n\n- **왜**: 통과하지 못한 검사가 남았어요(build, lint).");
  expect(findPersonReason(PersonCause.CI_ROUNDS, ci, [ci])).toMatchObject({
    text: null,
    itemsTitle: "통과하지 못한 검사",
    items: ["build", "lint"],
    tab: "pr",
  });
  const matrixNames: string = "test (18, ubuntu-latest), lint";
  const matrixCi: Comment = comment(`⚠️ CI 가 멈췄어요.\n\n- **왜**: 통과하지 못한 검사가 남았어요(${matrixNames}).`);
  const oldMatrixCi: Comment = comment(`⚠️ CI 가 실패했어요(${matrixNames}). 이어받아 주세요.`);
  for (const stop of [matrixCi, oldMatrixCi]) {
    expect(findPersonReason(PersonCause.CI_ROUNDS, stop, [stop])?.items).toEqual(["test (18, ubuntu-latest)", "lint"]);
  }
  const oldCi: Comment = comment("⚠️ CI 가 실패했어요(build, lint). 고치기를 2번 했으니 사람이 이어받아 주세요.");
  expect(findPersonReason(PersonCause.CI_ROUNDS, oldCi, [oldCi])).toMatchObject({
    text: null,
    itemsTitle: "통과하지 못한 검사",
    items: ["build", "lint"],
  });
  const oldFiles: Comment = comment("⚠️ 일꾼이 설정 파일을 고쳐 push 하지 않았어요: .github/claude.yml");
  expect(findPersonReason(PersonCause.FORBIDDEN_FILES, oldFiles, [oldFiles])).toMatchObject({
    itemsTitle: "손대려던 파일",
    items: [".github/claude.yml"],
    tab: "activity",
  });
  const files: Comment = comment("⚠️ 테스터가 고치면 안 되는 파일을 고쳐서 올리지 않았어요.\n\n- **왜**: 테스트 파일(tests/*)이 아닌 파일을 고쳤어요: src/a.ts");
  expect(findPersonReason(PersonCause.FORBIDDEN_FILES, files, [files])).toMatchObject({
    text: "테스트 파일(tests/*)이 아닌 파일을 고쳤어요.",
    items: ["src/a.ts"],
  });
  const workerFiles: Comment = comment(
    "⚠️ 일꾼이 고치면 안 되는 파일을 고쳐서 올리지 않았어요.\n\n- **왜**: 테스트 파일(tests/*)을 고쳤어요: tests/a.test.ts tests/b.test.ts. 테스트는 테스터가 써요.",
  );
  expect(findPersonReason(PersonCause.FORBIDDEN_FILES, workerFiles, [workerFiles])).toMatchObject({
    text: "테스트 파일(tests/*)을 고쳤어요.",
    items: ["tests/a.test.ts", "tests/b.test.ts"],
  });
});

test("보고에서 근거를 찾지 못한 까닭의 「전체 보기」는 멈춤 코멘트가 있는 활동 탭을 연다", (): void => {
  const workStop: Comment = comment("⚠️ 작업이 끝까지 가지 못했어요.\n\n- **왜**: 실행이 도중에 끊겼어요.");
  expect(findPersonReason(PersonCause.WORK_FAILED, workStop, [workStop])?.tab).toBe("activity");
  const testStop: Comment = comment("⚠️ 테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요.\n\n- **왜**: 테스터가 일부를 확인하지 못했어요.");
  expect(findPersonReason(PersonCause.TEST_UNKNOWN, testStop, [testStop])?.tab).toBe("activity");
});

test("바꾼 것 없이 끝난 일꾼은 결과 보고의 「못 한 것」을 까닭으로 보여 준다", (): void => {
  const result: Comment = comment(
    "🤖 Claude 실행 결과 (노드: code):\n\n## 한 일\n- 확인만 했어요.\n\n## 못 한 것\n- **설치와 빌드:** 명령 실행 승인을 요구해 실행되지 않았어요.\n- **화면 확인:** 앱을 띄우지 않았어요.\n    - 들여 쓴 줄\n\n## 바뀐 코드\n\n- 목록이 아님",
  );
  expect(findGuideWithReason(NOT_STARTED, onIssue([result]))).toMatchObject({
    guide: { cause: PersonCause.NO_CHANGE },
    reasonComment: null,
    reason: {
      text: null,
      itemsTitle: "일꾼이 하지 못했다고 적은 것",
      items: ["설치와 빌드: 명령 실행 승인을 요구해 실행되지 않았어요.", "화면 확인: 앱을 띄우지 않았어요."],
      tab: "overview",
    },
  });
});

test("뽑을 것이 없으면 까닭이 없다. 화면은 코멘트 원문을 보여 준다", (): void => {
  const unknown: Comment = comment("⚠️ 처음 보는 문구예요.");
  expect(findGuideWithReason(HALTED, onIssue([unknown]))).toMatchObject({
    reasonComment: unknown,
    reason: null,
  });
  expect(findPersonReason(PersonCause.TEST_UNKNOWN, OLD_STOP, [OLD_STOP])).toBeNull();
  expect(findPersonReason(PersonCause.HALTED, null, [])).toBeNull();
});
