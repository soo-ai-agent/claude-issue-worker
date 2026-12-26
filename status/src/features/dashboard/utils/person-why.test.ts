import { expect, test } from "vitest";

import { askText, personGuideOfDetail } from "./person";
import { personWhy, whyLineOfStopComment } from "./person-why";

import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import type { Comment } from "@/types/github/comment";

let minute: number = 0;
// 뒤에 만든 코멘트일수록 늦은 시각을 받는다
function comment(body: string): Comment {
  minute += 1;
  return { body: body, created_at: `2026-12-24T08:${String(minute).padStart(2, "0")}:00Z`, html_url: `https://github.invalid/c${minute}`, user: { type: "Bot" } } as Comment;
}

const HALTED: StageState = { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause: PersonCause.HALTED };
const NOT_STARTED: StageState = { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause: PersonCause.NOT_STARTED };

// 샌드박스 PR #32 의 테스터 보고를 본뜬 것. 판정 줄은 엔진이 빼고 올린다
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
// 예전 형식: 「왜」 줄이 없고 판정 낱말을 첫 줄에 적었다(샌드박스 PR #32 에 남아 있는 것)
const OLD_STOP: Comment = comment("⚠️ 테스터가 통과/실패를 판정하지 못했어요 (판정: BLOCKED). 사람이 확인해 주세요.\n로그: https://github.invalid/runs/1");

test("예전 형식의 멈춤 코멘트는 테스터 보고에서 확인하지 못한 것을 찾아 까닭으로 보여 준다", () => {
  const detail = personGuideOfDetail(HALTED, [comment("🤖 Claude 실행 결과 (노드: code):"), TEST_REPORT, OLD_STOP]);
  expect(detail?.guide.what).toBe("테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요.");
  expect(detail === null ? "" : askText(detail.guide.ask)).toBe("빌드가 되는지 직접 돌려 보고, 되면 병합해 주세요.");
  expect(detail?.reason).toEqual({
    text: "완료 기준 4개 중 3개 통과했어요. 남은 1개(빌드)는 실행 승인을 받지 못해 확인하지 못했고, 사람이 이어서 확인해야 해요.",
    target: "cd ui && npm ci && npm run build가 성공한다",
    others: 0,
    commands: ["cd ui && npm ci && npm run build"],
    itemsTitle: "직접 확인할 것",
    items: [],
    more: 0,
    tab: "test",
    url: TEST_REPORT.html_url,
  });
});

test("새 형식은 멈춤 코멘트의 「왜」에 적힌 까닭을 쓰고, 근거는 보고에서 찾는다", () => {
  const stop: Comment = comment([
    "⚠️ 테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요.", "",
    "- **왜**: 완료 기준 4개 중 3개는 통과했어요. 화면 쪽 빌드는 실행 권한이 없어 돌리지 못했어요.",
    "- **사람이 할 일**: 못 한 확인을 직접 해 보고, 괜찮으면 PR 을 병합해 주세요.",
  ].join("\n"));
  const reason = personWhy(PersonCause.TEST_UNKNOWN, stop, [TEST_REPORT, stop]);
  expect(reason?.text).toBe("완료 기준 4개 중 3개는 통과했어요. 화면 쪽 빌드는 실행 권한이 없어 돌리지 못했어요.");
  expect(reason?.commands).toEqual(["cd ui && npm ci && npm run build"]);
  // 명령은 엔진(봇)이 남긴 보고에서만 권한다. 다른 사람이 흉내 낸 보고면 글로만 보여 준다
  const fake: Comment = { ...TEST_REPORT, user: { type: "User" } };
  expect(personWhy(PersonCause.TEST_UNKNOWN, stop, [fake, stop])).toMatchObject({ commands: [], items: ["`cd ui && npm ci && npm run build`가 성공한다."] });
});

test("「왜」 줄에서 다른 곳을 가리키는 문장과 판정 낱말은 뺀다", () => {
  expect(whyLineOfStopComment("⚠️ 테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요.\n\n- **왜**: 테스터가 일부를 확인하지 못했어요(판정: BLOCKED). 무엇을 못 했는지는 바로 위 테스트 결과에 있어요."))
    .toBe("테스터가 일부를 확인하지 못했어요.");
  expect(whyLineOfStopComment("⚠️ 처음 보는 문구예요.\n\n- **왜**: 남은 문제는 바로 위 결과에 있어요.")).toBeNull();
  expect(whyLineOfStopComment(OLD_STOP.body)).toBeNull();
});

test("테스트가 여러 번 통과하지 못했으면 통과하지 못한 완료 기준을, 표에 없으면 실패 원인을 보여 준다", () => {
  const stop: Comment = comment("⚠️ 테스트가 3번 통과하지 못해 멈췄어요.\n\n- **왜**: 일꾼이 여러 번 고쳤지만 아직 풀리지 않았어요. 남은 문제는 바로 위 결과에 있어요.");
  const failed: Comment = comment("## 🧪 Claude 테스트 — ❌ 실패 (3/3)\n\n## 완료 기준별 결과\n\n완료 기준 2개 중 1개 통과\n\n| 완료 기준 | 결과 | 어떻게 확인했나 |\n|---|---|---|\n| 음수 수량은 거부한다. | ❌ 실패 | -1 을 넣으면 오류를 기대했지만 합계가 나왔어요. |\n| 합계를 보여 준다. | ✅ 통과 | 확인했어요. |\n\n## 실패 원인\n\n- `src/cart.js:10` 기대 RangeError, 실제 -1000");
  expect(personWhy(PersonCause.TEST_ROUNDS, stop, [failed, stop])).toMatchObject({
    text: "일꾼이 여러 번 고쳤지만 아직 풀리지 않았어요.",
    itemsTitle: "통과하지 못한 것",
    target: "음수 수량은 거부한다",
    items: ["음수 수량은 거부한다. — -1 을 넣으면 오류를 기대했지만 합계가 나왔어요."],
    tab: "test",
  });
  const withoutTable: Comment = comment("## 🧪 Claude 테스트 — ❌ 실패 (3/3)\n\n## 실패 원인\n\n- `src/cart.js:10` 기대 RangeError, 실제 -1000\n- `src/cart.js:20` 기대 0, 실제 NaN\n## 테스트 명령\n\n- 목록이 아님");
  expect(personWhy(PersonCause.TEST_ROUNDS, stop, [withoutTable, stop])?.items)
    .toEqual(["`src/cart.js:10` 기대 RangeError, 실제 -1000", "`src/cart.js:20` 기대 0, 실제 NaN"]);
});

test("리뷰는 남은 고칠 점을 앞의 세 줄만 보여 주고 나머지는 수로 알린다", () => {
  const review: Comment = comment(`## 🔍 Claude 코드 리뷰 — ❌ 수정 필요 (3/3)\n\n## 지적\n\n1. \`a.ts:1\` 첫째\n2. \`a.ts:2\` 둘째\n   - 덧붙임\n3. \`a.ts:3\` ${"긴".repeat(200)}\n4. 넷째\n5. 다섯째\n\n## 확인하지 못한 것\n\n- 없음\n<!-- claude-review sha=abc -->`);
  const stop: Comment = comment("⚠️ 리뷰에서 3번 고쳐도 고칠 점이 남아 멈췄어요.");
  const reason = personWhy(PersonCause.REVIEW_ROUNDS, stop, [review, stop]);
  expect(reason).toMatchObject({ text: null, target: "5", itemsTitle: "남은 고칠 점", more: 2, tab: "review", url: review.html_url });
  expect(reason?.items.slice(0, 2)).toEqual(["`a.ts:1` 첫째", "`a.ts:2` 둘째"]);
  expect(reason?.items[2]).toHaveLength(161);
  // 판단하지 못한 리뷰는 「확인하지 못한 것」을 본다. "없음" 은 항목이 아니다
  expect(personWhy(PersonCause.REVIEW_UNKNOWN, comment("⚠️ 리뷰어가 통과인지 판단하지 못했어요."), [review])).toBeNull();
});

test("검사 이름과 파일 이름은 멈춤 코멘트에서 읽는다. 예전 형식은 첫 줄에서 읽는다", () => {
  const ci: Comment = comment("⚠️ CI 자동 검사가 2번 고쳐도 통과하지 못해 멈췄어요.\n\n- **왜**: 통과하지 못한 검사가 남았어요(build, lint).");
  expect(personWhy(PersonCause.CI_ROUNDS, ci, [ci])).toMatchObject({ text: "통과하지 못한 검사가 남았어요(build, lint).", target: "build, lint", tab: "pr" });
  const oldCi: Comment = comment("⚠️ CI 가 실패했어요(build, lint). 고치기를 2번 했으니 사람이 이어받아 주세요.");
  expect(personWhy(PersonCause.CI_ROUNDS, oldCi, [oldCi])).toMatchObject({ text: null, target: "build, lint" });
  const oldFiles: Comment = comment("⚠️ 일꾼이 설정 파일을 고쳐 push 하지 않았어요: .github/claude.yml");
  expect(personWhy(PersonCause.FORBIDDEN_FILES, oldFiles, [oldFiles])).toMatchObject({ target: ".github/claude.yml", tab: null, url: oldFiles.html_url });
  const files: Comment = comment("⚠️ 테스터가 고치면 안 되는 파일을 고쳐서 올리지 않았어요.\n\n- **왜**: 테스트 파일(tests/*)이 아닌 파일을 고쳤어요: src/a.ts");
  expect(personWhy(PersonCause.FORBIDDEN_FILES, files, [files])).toMatchObject({ text: "테스트 파일(tests/*)이 아닌 파일을 고쳤어요: src/a.ts", target: "src/a.ts" });
});

test("바꾼 것 없이 끝난 일꾼은 결과 보고의 「못 한 것」을 까닭으로 보여 준다", () => {
  // 샌드박스 이슈 #31 의 일꾼 보고를 본뜬 것
  const result: Comment = comment("🤖 Claude 실행 결과 (노드: code):\n\n## 한 일\n- 확인만 했어요.\n\n## 못 한 것\n- **설치와 빌드:** 명령 실행 승인을 요구해 실행되지 않았어요.\n- **화면 확인:** 앱을 띄우지 않았어요.\n    - 들여 쓴 줄\n\n## 바뀐 코드\n\n- 목록이 아님");
  expect(personGuideOfDetail(NOT_STARTED, [result])).toMatchObject({
    guide: { cause: PersonCause.NO_CHANGE },
    why: null,
    reason: { text: null, itemsTitle: "일꾼이 하지 못했다고 적은 것", items: ["설치와 빌드: 명령 실행 승인을 요구해 실행되지 않았어요.", "화면 확인: 앱을 띄우지 않았어요."], tab: null },
  });
});

test("부탁 문장에 뽑은 대상을 넣고, 문장에 다 들어간 항목은 아래에 또 적지 않는다", () => {
  const stop: Comment = comment("⚠️ 테스트를 끝까지 돌리지 못해 통과인지 알 수 없어요.");
  const row = (criterion: string): string => `| ${criterion} | ➖ 자동으로 확인 못 함 | 화면 모양이라 못 했어요. |`;
  const head: string = "## 🧪 Claude 테스트 — ⚠️ 실행 불가\n\n## 완료 기준별 결과\n\n| 완료 기준 | 결과 | 어떻게 확인했나 |\n|---|---|---|\n";
  const one = personGuideOfDetail(HALTED, [{ ...stop, body: `${head}${row("버튼이 파란색이다.")}` }, stop]);
  expect(one === null ? "" : askText(one.guide.ask)).toBe("「버튼이 파란색이다」가 맞는지 직접 확인하고, 맞으면 병합해 주세요.");
  expect(one?.reason?.items).toEqual([]);
  const two = personGuideOfDetail(HALTED, [{ ...stop, body: `${head}${row("버튼이 파란색이다.")}\n${row("글자가 크다.")}` }, stop]);
  expect(two === null ? "" : askText(two.guide.ask)).toBe("「버튼이 파란색이다」 외 1개가 맞는지 직접 확인하고, 맞으면 병합해 주세요.");
  expect(two?.reason?.items).toEqual(["버튼이 파란색이다.", "글자가 크다."]);
});

test("뽑을 것이 없으면 까닭이 없다. 화면은 코멘트 원문을 보여 준다", () => {
  const unknown: Comment = comment("⚠️ 처음 보는 문구예요.");
  expect(personGuideOfDetail(HALTED, [unknown])).toMatchObject({ why: unknown, reason: null });
  expect(personWhy(PersonCause.TEST_UNKNOWN, OLD_STOP, [OLD_STOP])).toBeNull();
  expect(personWhy(PersonCause.HALTED, null, [])).toBeNull();
});
