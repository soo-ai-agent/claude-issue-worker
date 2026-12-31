import { expect, test } from "vitest";

import { makeLogLines } from "./logs";
import { LineKind, pickLastSections, getLineKind, splitSections } from "./sections";
import { getDoneText, readIssueNumbers, makeLogSummary, pickSummaryFiles } from "./summary";
import { StatusTone } from "@/types/status-tone";
import type { LogFact } from "@/features/logs/types/log-fact";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogLine } from "@/features/logs/types/log-line";
import type { LogSection } from "@/features/logs/types/log-section";
import type { LogSummary } from "@/features/logs/types/log-summary";

const WORK: string[] = [
  "공유 스킬을 이었어요(soo-ai-agent/agent-skills@f21d7ef): agentic-coding",
  "Switched to a new branch 'claude/issue-7'",
  "── 계획을 세워요",
  "→ Read  /home/runner/work/claude-worker-sandbox/src/cart…",
  "💬 ## 할 일 1. `src/cart.js` 에 `getItemCount(items)` 를 추가합니다.",
  "✅ 완료  (턴 3)",
  "→ Bash  cat >> src/cart.js <<'EOF'",
  "⚠ 도구 오류  This Bash command contains multiple operations. The following part req…",
  '→ Bash  git add src/cart.js && git commit -q -m "feat: getItemCount 추가"',
  "remote: ",
  "커밋을 올렸어요: feat: getItemCount 추가",
  "⚠ 도구 오류  This command requires approval",
  "✅ 완료  (턴 14)",
  "To https://github.com/soo-ai-agent/claude-worker-sandbox",
  "   0c8f190..d35ca74  claude/issue-7 -> claude/issue-7",
  "branch 'claude/issue-7' set up to track 'origin/claude/issue-7'.",
  "PR #8 생성됨 (claude/issue-7 → main)",
  "테스터를 띄웠어요 — 통과하면 테스터가 리뷰어를 띄워요",
];

const TEST: string[] = [
  "✅ 완료  (턴 8)",
  "VERDICT: PASSED",
  "## 쓴 테스트",
  "- 커밋: `6dd616d test: getItemCount 완료 기준 테스트 추가`",
  "## 실패 원인",
  "없음",
  "✔ 할인율이 0 미만이거나 100 초과면 RangeError 를 던진다 (0.353367ms)",
  "ℹ tests 11",
  "ℹ pass 11",
  "ℹ fail 0",
  "테스트 명령 종료 코드: 0",
  "To https://github.com/soo-ai-agent/claude-worker-sandbox",
  "   d35ca74..6dd616d  claude/issue-7 -> claude/issue-7",
  "통과 — 리뷰어를 띄웠어요",
];

const REVIEW: string[] = [
  "✅ 완료  (턴 4)",
  "VERDICT: APPROVED",
  "",
  "## 지적",
  "",
  "없음",
  "",
  "- `src/cart.js` 의 `getItemCount(items)` 는 명세와 맞습니다.",
  "",
  "## 확인하지 못한 것",
  "",
  "- `npm test` 와 `node -e` 는 실행하지 않았습니다.",
];

function factsOf(role: string, lines: readonly string[]): Record<string, string> {
  return Object.fromEntries(makeLogSummary(role, lines).facts.map((found: LogFact): [string, string] => [found.label, found.value]));
}

test("일꾼: 계획, 커밋, PR, push, 넘겨준 곳, 도구 오류", (): void => {
  expect(factsOf("work", WORK)).toEqual({
    계획: "세움",
    커밋: "1개 · feat: getItemCount 추가",
    PR: "#8 생성",
    push: "올림",
    "도구 오류": "2번",
  });
  expect(makeLogSummary("work", WORK).handoff).toBe("테스터에게 넘겼어요");
  expect(makeLogSummary("work", ["변경 없음 — 리뷰/분석만 수행"]).handoff).toBe("변경이 없어 넘기지 않았어요");
});

test("테스터: 판정, 통과·실패 수, 종료 코드, 테스트 커밋", (): void => {
  const summary: Omit<LogSummary, "doneText"> = makeLogSummary("test", TEST);
  expect(factsOf("test", TEST)).toEqual({
    판정: "PASSED",
    테스트: "통과 11 · 실패 0",
    "종료 코드": "0",
    "테스트 커밋": "6dd616d test: getItemCount 완료 기준 테스트 추가",
  });
  expect(summary.facts.every((found: LogFact): boolean => found.tone === StatusTone.OK)).toBe(true);
  expect(summary.handoff).toBe("리뷰어에게 넘겼어요");
  const failed: Omit<LogSummary, "doneText"> = makeLogSummary("test", ["VERDICT: FAILED", "ℹ fail 2", "테스트 명령 종료 코드: 1", "재작업 트리거됨 (앞선 0회)"]);
  expect(failed.facts.map((found: LogFact): StatusTone => found.tone)).toEqual([StatusTone.FAILED, StatusTone.FAILED, StatusTone.FAILED, StatusTone.IDLE]);
  expect(failed.handoff).toBe("일꾼에게 다시 맡겼어요");
});

test("테스터: 통과라고 적었어도 테스트 명령이 실패했으면 판정은 실패다", (): void => {
  const verdictOf = (lines: readonly string[]): string => factsOf("test", lines).판정;
  expect(verdictOf(["VERDICT: PASSED", "테스트 명령 종료 코드: 1"])).toBe("FAILED");
  expect(verdictOf(["VERDICT: PASSED", ".....테스트 명령 종료 코드: 124"])).toBe("FAILED");
});

test("테스터: 테스트 명령을 돌리기 전에 멈췄으면 판정이 없고, 돌리기만 했으면 종료 코드가 판정이다", (): void => {
  const verdictOf = (lines: readonly string[]): string => factsOf("test", lines).판정;
  const onlyRun: string = "── 2/4 테스트 쓰기 — 사람이 push 한 변경이라 건너뛰어요";
  expect(verdictOf(["VERDICT: PASSED", "⚠️ 테스터가 다른 파일을 고쳤어요"])).toBeUndefined();
  expect(verdictOf([onlyRun, "테스트 명령 종료 코드: 0"])).toBe("PASSED");
});

test("리뷰어: 판정, 지적 수, 넘겨준 곳", (): void => {
  expect(factsOf("review", REVIEW)).toEqual({ 판정: "APPROVED", 지적: "0개" });
  expect(makeLogSummary("review", REVIEW).handoff).toBe("지켜보기에게 넘겼어요(자동 검사)");
});

test("착수: 새 줄(이유 포함)과 예전 줄을 다 읽는다", (): void => {
  const now: string[] = ["issue #7: 착수해요", "issue #9: 건너뜀 — 완료 기준이 없어 질문했어요", "issue #10: 건너뜀 — 이미 PR 이 있어요", "검사 3건, 착수 1건, 질문 1건"];
  expect(factsOf("dispatch", now)).toEqual({
    검사: "3건",
    착수: "1건",
    건너뜀: "1건",
    질문: "1건",
  });
  expect(makeLogSummary("dispatch", now).handoff).toBe("이슈 #7 착수 · 건너뜀 1건 · 질문 1건");
  expect(makeLogSummary("dispatch", ["issue #7 착수", "검사 1건, 착수 1건, 질문 0건"]).handoff).toBe("이슈 #7 착수");
  expect(makeLogSummary("dispatch", ["claude 라벨이 붙은 열린 이슈 0개를 봐요", "검사 0건, 착수 0건, 질문 0건"])).toMatchObject({ handoff: "맡을 이슈 없음", isLastLogLine: false });
  const many: string[] = ["issue #1: 착수해요", "issue #2: 착수해요", "issue #3: 착수해요", "검사 3건, 착수 3건, 질문 0건"];
  expect(makeLogSummary("dispatch", many).handoff).toBe("착수 3건");
});

test("지켜보기: CI, 관문, 마지막 조치", (): void => {
  expect(factsOf("watch", ["PR #8 CI success"])).toEqual({ "자동 검사": "#8 success" });
  expect(makeLogSummary("watch", ["PR #8 CI success"])).toMatchObject({
    handoff: "자동 검사 · #8 success",
    isLastLogLine: false,
  });
  expect(makeLogSummary("watch", ["한도 라벨 0건, CI 대기(claude-ci) 0건을 봐요 — PR 뒤 자동화 on, 자동 병합 observe"])).toEqual({ facts: [], handoff: "자동 검사 대기 없음", isLastLogLine: false });
  expect(makeLogSummary("watch", ["한도 라벨 1건, CI 대기(claude-ci) 2건을 봐요 — PR 뒤 자동화 on"]).handoff).toBe("한도 라벨 1건 · 자동 검사 대기 2건");
  expect(makeLogSummary("watch", ["PR #9: CI failure — 실패 1", "PR #9: 고치기 요청을 남겼어요"]).handoff).toBe("PR #9 → 일꾼에게(자동 검사 고치기)");
  expect(makeLogSummary("watch", ["PR #9: 병합했어요"]).handoff).toBe("PR #9 병합함");
  expect(makeLogSummary("watch", ["#17: 한도 리셋 시각 12-20 09:00 전이라 기다려요"]).handoff).toBe("#17 사용량 한도가 풀리기를 기다림");
  expect(makeLogSummary("watch", ["#17: 한도 리셋 시각이 지나 다시 돌렸어요 — run 5"]).handoff).toBe("#17 의 멈춘 일을 다시 돌림");
  const gated: string[] = [
    "PR #8: CI success — 검사 성공 3 · 대기 0",
    "PR #8: 관문 ✓ 리뷰 승인",
    "PR #8: 관문 ✗ 오늘 병합 한도",
    "PR #8: claude-passed 를 붙여요 — 걸린 항목이 있어 병합는 사람이 해요.",
  ];
  expect(factsOf("watch", gated)).toEqual({
    "자동 검사": "#8 success",
    관문: "✓ 1 · ✗ 1",
    "마지막 조치": "claude-passed 를 붙여요 — 걸린 항목이 있어 병합는 사람이 해요.",
  });
  expect(makeLogSummary("watch", gated).handoff).toBe("PR #8 → 사람에게(병합 결정)");
});

test("정리: 닫은 이슈를 번호로, 없으면 「정리할 것 없음」", (): void => {
  expect(makeLogSummary("cleanup", [])).toEqual({
    facts: [],
    handoff: "정리할 것 없음",
    isLastLogLine: false,
  });
  expect(makeLogSummary("cleanup", ["issue #7: PR #8 이 병합돼 닫았어요", "PR #9: 이슈 #3 가 열려 있어 그대로 둬요"]).handoff).toBe("이슈 #7 닫음");
  const nothing: string[] = [
    "착수한 열린 이슈 1개를 봐요",
    "issue #9: 열린 PR 이 있어 그대로 둬요",
    "열린 PR 1개를 봐요",
    "PR #10: 이슈 #9 가 열려 있어 그대로 둬요",
    "정리할 것이 없어요 (이슈 1개, PR 1개 확인)",
  ];
  expect(factsOf("cleanup", nothing)).toEqual({ 닫음: "0개", "그대로 둠": "2개" });
  expect(makeLogSummary("cleanup", nothing).handoff).toBe("정리할 것 없음");
});

const WORKSPACE: string[] = [
  "→ Bash  cat src/cart.js; ls test tests 2>/dev/null; cat package.json",
  "⚠ 도구 오류  This Bash command contains multiple operations. The following part req…",
  "💬 Python 대신 Edit 도구로 고칠게요.",
  "→ Edit  /home/runner/work/claude-worker-sandbox/claude-worker-sandbox/src/cart…",
  '→ Bash  git add src/cart.js test/cart.test.js && git commit -q -m "feat:장바구니가 …',
  "💬 `src/cart.js`에 `isEmpty(items)`를 추가하고 JSDoc도 달았습니다. `npm test`는 14개 모두 통과했고, 커밋은 `9ae20da …",
  "✅ 완료  (턴 8)",
  "remote: ",
  "remote: Create a pull request for 'workspace/demo' on GitHub by visiting:        ",
  "remote: ",
];

test("작업공간: 커밋 수와 Claude 가 마지막에 한 말, git 출력은 안 써요", (): void => {
  const summary: Omit<LogSummary, "doneText"> = makeLogSummary("workspace", WORKSPACE);
  expect(summary.handoff).toBe("커밋 1개 · src/cart.js에 isEmpty(items)를…");
  expect(summary.handoff.length).toBeLessThanOrEqual(40);
  expect(factsOf("workspace", WORKSPACE)).toMatchObject({
    커밋: "1개 · feat:장바구니가 …",
    "도구 오류": "1번",
  });
  expect(makeLogSummary("workspace", ["→ Bash  ls", "✅ 완료  (턴 5)", "remote: "]).handoff).toBe("→ Bash  ls");
  expect(makeLogSummary("workspace", ["── 2/3 처리 — Claude 가 요청을 처리해요", "→ Bash  ls", "── 3/3 정리 — 변경 버리기, 대화 기록"]).handoff).toBe("→ Bash  ls");
});

test("모르는 형식은 깨지지 않고 마지막 줄로 물러난다", (): void => {
  expect(makeLogSummary("nope", ["→ Bash  ls", "✅ 완료  (턴 1)", "끝", ""]).handoff).toBe("끝");
  expect(makeLogSummary("watch", ["알 수 없는 줄"])).toEqual({
    facts: [],
    handoff: "알 수 없는 줄",
    isLastLogLine: true,
  });
});

test("줄 종류를 가리고 구획으로 나눈다", (): void => {
  const lines: LogLine[] = makeLogLines(WORK);
  expect(lines.map(getLineKind).slice(1, 8)).toEqual([LineKind.GIT, LineKind.SECTION, LineKind.TOOL, LineKind.SAID, LineKind.DONE, LineKind.TOOL, LineKind.ERROR]);
  expect(getLineKind(makeLogLines(["✔ RangeError 를 던진다"])[0])).toBe(LineKind.TEST);
  expect(getLineKind(makeLogLines(["PR #8: 관문 ✓ 리뷰 승인"])[0])).toBe(LineKind.DECISION);
  expect(splitSections(lines).map((section: LogSection): (string | number)[] => [section.title, section.lines.length])).toEqual([
    ["진행", 1],
    ["git 출력", 1],
    ["계획을 세워요 · Claude 호출 1", 4],
    ["구현 · Claude 호출 2", 7],
    ["git 출력", 3],
    ["진행", 2],
  ]);
  expect(splitSections(makeLogLines(TEST)).map((section: LogSection): string => section.title)).toEqual(["Claude 호출 1", "보고서", "테스트 출력", "git 출력", "진행"]);
});

test("긴 로그는 전체로 나눈 뒤 뒤에서 자르고, 걸친 구획에 표시를 붙인다", (): void => {
  const sections: LogSection[] = splitSections(makeLogLines(WORK));
  const last: LogSection[] = pickLastSections(sections, 4);
  expect(last.map((section: LogSection): (string | number)[] => [section.title, section.lines.length])).toEqual([
    ["git 출력 (앞부분 잘림)", 2],
    ["진행", 2],
  ]);
  expect(last[0].lines[0].text).toBe(WORK[14]);
  expect(pickLastSections(sections, 1000)).toEqual(sections);
});

test("목록 요약은 자주 도는 역할을 뒤로 미루고 따로 센다", (): void => {
  const files = [{ role: "dispatch" }, { role: "cleanup" }, { role: "work" }, { role: "watch" }, { role: "dispatch" }];
  expect(pickSummaryFiles(files, 1, 2).map((file): string => file.role)).toEqual(["work", "dispatch", "cleanup"]);
});

test("일꾼: 끝에 한꺼번에 올린 커밋도 Claude 가 부른 git commit 으로 센다", (): void => {
  const lines: string[] = [...WORK.slice(0, 13), '→ Bash  git commit -q -m "docs: getItemCount 개발일지 추가', ...WORK.slice(13)];
  const commit: LogFact | undefined = makeLogSummary("work", lines).facts.find((found: LogFact): boolean => found.label === "커밋");
  expect(commit?.value).toBe("2개 · docs: getItemCount 개발일지 추가");
});

test("주기 점검 로그가 다룬 이슈 번호를 겹치지 않게 작은 번호부터 읽고, 넘어가기만 한 이슈는 뺀다", (): void => {
  expect(
    readIssueNumbers([
      "claude 라벨이 붙은 열린 이슈 2개를 봐요",
      "issue #17: 착수해요",
      "issue #15: 건너뜀 — 이미 착수했고 사람 답이 없어요",
      "PR #16: 이슈 #15 가 열려 있어 그대로 둬요",
      "issue #7: PR #8 이 병합돼 닫았어요",
      "issue #17: 착수해요",
      "PR #16: CI success — 검사 성공 0 · 대기 0",
    ]),
  ).toEqual([7, 17]);
  expect(readIssueNumbers(["한도 라벨 0건, CI 대기(claude-ci) 0건을 봐요"])).toEqual([]);
});

test("한 일: 머리말에 did 가 있으면 그것을, 없으면 본문에서 뽑고, 못 뽑으면 빈 글", (): void => {
  const header: LogHeader = {
    role: "work",
    runId: 1,
    attempt: 1,
    target: null,
    issue: null,
    status: "success",
    started: "",
    finished: "",
    doneText: "엔진이 남긴 문장이에요.",
  };
  expect(getDoneText(header, "work", WORK)).toBe("엔진이 남긴 문장이에요.");
  expect(getDoneText({ ...header, doneText: null }, "work", WORK)).toBe("커밋 1개를 만들었어요. PR #8 을 열었어요.");
  expect(getDoneText(null, "work", ["알 수 없는 줄"])).toBe("");
  expect(getDoneText(null, "nope", ["VERDICT: APPROVED"])).toBe("");
});

test("한 일 — 일꾼: 고친 파일 수, 커밋 수, 연 PR", (): void => {
  expect(
    getDoneText(null, "work", [
      "→ Edit  src/cart.js",
      '→ Bash  git add src/cart.js && git commit -m "feat:가장 싼 항목 이름을 돌려주는 getCheapes…',
      "→ Write  brain/개발일지/2026-12-25 가장 싼 항목 이름.md",
      "→ Edit  brain/Main.md",
      '→ Bash  git add brain && git commit -m "docs:가장 싼 항목 이름 개발일지 남기기" -m "할 일: 2/2…',
      "커밋을 올렸어요: docs:가장 싼 항목 이름 개발일지 남기기",
      "Everything up-to-date",
      "PR #36 생성됨 (claude/issue-35 → develop)",
      "테스터를 띄웠어요 — 통과하면 테스터가 리뷰어를 띄워요",
    ]),
  ).toBe("파일 3개를 고쳐 커밋 2개를 만들었어요. PR #36 을 열었어요.");
  expect(getDoneText(null, "work", ["변경 없음 — 리뷰/분석만 수행"])).toBe("살펴봤지만 코드는 바꾸지 않았어요.");
});

test("한 일 — 테스터: 판정과 테스터가 적은 까닭, 까닭이 없으면 통과 수", (): void => {
  expect(
    getDoneText(null, "test", [
      "── 2/4 테스트 쓰기 — Claude 가 완료 기준을 테스트로 옮겨요",
      "💬 테스트 36개와 화면 테스트 5개가 모두 통과해 커밋까지 마쳤고… VERDICT: PASSED REASON: 완료 기준 3개…",
      "VERDICT: PASSED",
      "REASON: 완료 기준 3개가 모두 통과했어요. 기존 검사와 화면 검사도 전부 통과했어요.",
      "ℹ pass 36",
      "테스트 명령 종료 코드: 0",
      "통과 — 리뷰어를 띄웠어요",
    ]),
  ).toBe("테스트를 쓰고 돌려 통과시켰어요. 완료 기준 3개가 모두 통과했어요. 기존 검사와 화면 검사도 전부 통과했어요.");
  expect(getDoneText(null, "test", TEST)).toBe("테스트를 쓰고 돌려 통과시켰어요. 테스트 11개가 통과했어요.");
  expect(getDoneText(null, "test", ["VERDICT: PASSED", "테스트 명령 종료 코드: 1"])).toBe("테스트를 쓰고 돌렸는데 통과하지 못했어요.");
  expect(getDoneText(null, "test", ["diff 없음 — 테스트 생략"])).toBe("");
});

test("한 일 — 리뷰어: 판정과 리뷰어가 적은 까닭, 고칠 점 수", (): void => {
  expect(getDoneText(null, "review", ["VERDICT: APPROVED", "REASON: 요청한 대로 장바구니에서 가장 싼 항목의 이름을 알려 줘요. 머지 전에 고칠 문제는 찾지 못했어요.", "", "## 지적", "", "없음"])).toBe(
    "바뀐 코드를 읽고 고칠 점 없이 통과시켰어요. 요청한 대로 장바구니에서 가장 싼 항목의 이름을 알려 줘요. 머지 전에 고칠 문제는 찾지 못했어요.",
  );
  expect(getDoneText(null, "review", REVIEW)).toBe("바뀐 코드를 읽고 고칠 점 없이 통과시켰어요.");
  expect(getDoneText(null, "review", ["VERDICT: CHANGES_REQUESTED", "## 지적", "1. 하나", "2. 둘", "재작업 트리거됨 (앞선 0회)"])).toBe("바뀐 코드를 읽고 고칠 점 2개를 찾았어요.");
  expect(getDoneText(null, "review", ["테스터가 먼저 돌아요 — 통과하면 테스터가 리뷰어를 띄워요"])).toBe("");
});

test("한 일 — 착수·지켜보기·정리: 맡긴 이슈, PR 마다 한 조치, 닫은 것", (): void => {
  expect(getDoneText(null, "dispatch", ["claude 라벨이 붙은 열린 이슈 3개를 봐요", "issue #35: 착수해요", "검사 3건, 착수 1건, 질문 0건"])).toBe("이슈 #35 를 일꾼에게 맡겼어요.");
  expect(getDoneText(null, "dispatch", ["issue #15: 건너뜀 — 이미 착수했고 사람 답이 없어요", "검사 3건, 착수 0건, 질문 0건"])).toBe("이슈 3개를 살펴봤지만 새로 맡길 것은 없었어요.");
  expect(
    getDoneText(null, "watch", [
      "한도 라벨 0건, CI 대기(claude-ci) 1건을 봐요 — PR 뒤 자동화 on, 자동 병합 observe",
      "PR #30: CI success — 검사 성공 0 · 대기 0",
      "PR #30: 관문 ✗ 기본 브랜치(main)로 가지 않음 — 대상 main",
      "PR #30: claude-passed 를 붙여요 — 걸린 항목이 있어 병합은 사람이 해요.",
    ]),
  ).toBe("PR #30 이 자동 검사를 통과해 사람이 병합하도록 넘겼어요.");
  expect(getDoneText(null, "watch", ["PR #36: CI success — 검사 성공 2 · 대기 0", "PR #36: 관문을 모두 지나 84b83c5 를 병합했어요"])).toBe("PR #36 이 자동 검사를 통과해 병합했어요.");
  expect(getDoneText(null, "watch", ["한도 라벨 0건, CI 대기(claude-ci) 0건을 봐요 — PR 뒤 자동화 on, 자동 병합 observe"])).toBe("지켜볼 PR 이 없었어요.");
  expect(getDoneText(null, "cleanup", ["issue #7: PR #8 이 병합돼 닫았어요", "PR #9: 이슈 #3 가 열려 있어 그대로 둬요"])).toBe("일이 끝난 이슈 #7 를 닫았어요.");
  expect(getDoneText(null, "cleanup", ["정리할 것이 없어요 (이슈 3개, PR 3개 확인)"])).toBe("끝난 일이 없어 정리한 것이 없어요.");
});

test("한 일 — 스킬 채점·예전 대화로 작업: 채점한 스킬과 점수, 만든 커밋 수", (): void => {
  expect(getDoneText(null, "eval", ["## 🧪 Eval — code-reviewer", "", "✅ 통과", "| **전체** | 80% | **80%** | ±0 |"])).toBe("스킬 code-reviewer 을 채점했어요. 점수는 80% 예요. 기준을 지켰어요.");
  expect(getDoneText(null, "workspace", WORKSPACE)).toBe("대화에서 부탁받은 대로 고쳐 커밋 1개를 만들었어요.");
  expect(getDoneText(null, "workspace", ["→ Bash  ls", "✅ 완료  (턴 5)"])).toBe("대화에 답했고 코드는 바꾸지 않았어요.");
});
