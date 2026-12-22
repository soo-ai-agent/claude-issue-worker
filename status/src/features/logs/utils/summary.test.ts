import { expect, test } from "vitest";

import { StatusTone } from "@/types/status-tone";

import { logLines } from "./logs";
import { LineKind, lastSections, lineKind, splitSections } from "./sections";
import { countFindings, issueNumbersOf, summarizeLog, summaryTargets } from "./summary";

// 실제 로그(claude-worker-sandbox 의 claude-logs 브랜치)에서 필요한 줄만 남겼어요
const WORK: string[] = [
  "공유 스킬을 이었어요(soo-ai-agent/agent-skills@f21d7ef): agentic-coding",
  "Switched to a new branch 'claude/issue-7'",
  "── 계획을 세워요",
  "→ Read  /home/runner/work/claude-worker-sandbox/src/cart…",
  "💬 ## 할 일 1. `src/cart.js` 에 `getItemCount(items)` 를 추가합니다.",
  "✅ 완료  (턴 3)",
  "→ Bash  cat >> src/cart.js <<'EOF'",
  "⚠ 도구 오류  This Bash command contains multiple operations. The following part req…",
  "→ Bash  git add src/cart.js && git commit -q -m \"feat: getItemCount 추가\"",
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

function factsOf(role: string, lines: string[]): Record<string, string> {
  return Object.fromEntries(summarizeLog(role, lines).facts.map((found) => [found.label, found.value]));
}

test("일꾼: 계획, 커밋, PR, push, 넘겨준 곳, 도구 오류", () => {
  expect(factsOf("work", WORK)).toEqual({
    계획: "세움", 커밋: "1개 · feat: getItemCount 추가", PR: "#8 생성", push: "올림", "도구 오류": "2번",
  });
  expect(summarizeLog("work", WORK).handoff).toBe("테스터에게 넘겼어요");
  expect(summarizeLog("work", ["변경 없음 — 리뷰/분석만 수행"]).handoff).toBe("변경이 없어 넘기지 않았어요");
});

test("테스터: 판정, 통과·실패 수, 종료 코드, 테스트 커밋", () => {
  const summary = summarizeLog("test", TEST);
  expect(factsOf("test", TEST)).toEqual({
    판정: "PASSED", 테스트: "통과 11 · 실패 0", "종료 코드": "0", "테스트 커밋": "6dd616d test: getItemCount 완료 기준 테스트 추가",
  });
  expect(summary.facts.every((found) => found.tone === StatusTone.OK)).toBe(true);
  expect(summary.handoff).toBe("리뷰어에게 넘겼어요");
  const failed = summarizeLog("test", ["VERDICT: FAILED", "ℹ fail 2", "테스트 명령 종료 코드: 1", "재작업 트리거됨 (앞선 0회)"]);
  expect(failed.facts.map((found) => found.tone)).toEqual([StatusTone.FAILED, StatusTone.FAILED, StatusTone.FAILED, StatusTone.IDLE]);
  expect(failed.handoff).toBe("일꾼에게 다시 맡겼어요");
});

test("리뷰어: 판정, 지적 수, 넘겨준 곳", () => {
  expect(factsOf("review", REVIEW)).toEqual({ 판정: "APPROVED", 지적: "0개" });
  expect(summarizeLog("review", REVIEW).handoff).toBe("지켜보기에게 넘겼어요(CI 확인)");
  expect(countFindings(["## 지적", "- 하나", "  - 하나의 설명", "- 둘", "## 확인하지 못한 것", "- 셋"])).toBe(2);
  expect(countFindings(["VERDICT: APPROVED"])).toBeNull();
});

test("착수: 새 줄(이유 포함)과 예전 줄을 다 읽는다", () => {
  const now = ["issue #7: 착수해요", "issue #9: 건너뜀 — 완료 기준이 없어 질문했어요", "issue #10: 건너뜀 — 이미 PR 이 있어요", "검사 3건, 착수 1건, 질문 1건"];
  expect(factsOf("dispatch", now)).toEqual({ 검사: "3건", 착수: "1건", 건너뜀: "1건", 질문: "1건" });
  expect(summarizeLog("dispatch", now).handoff).toBe("이슈 #7 착수 · 건너뜀 1건 · 질문 1건");
  expect(summarizeLog("dispatch", ["issue #7 착수", "검사 1건, 착수 1건, 질문 0건"]).handoff).toBe("이슈 #7 착수");
  expect(summarizeLog("dispatch", ["claude 라벨이 붙은 열린 이슈 0개를 봐요", "검사 0건, 착수 0건, 질문 0건"]))
    .toMatchObject({ handoff: "맡을 이슈 없음", fromLog: false });
  const many = ["issue #1: 착수해요", "issue #2: 착수해요", "issue #3: 착수해요", "검사 3건, 착수 3건, 질문 0건"];
  expect(summarizeLog("dispatch", many).handoff).toBe("착수 3건");
});

test("지켜보기: CI, 관문, 마지막 조치", () => {
  expect(factsOf("watch", ["PR #8 CI success"])).toEqual({ CI: "#8 success" });
  expect(summarizeLog("watch", ["PR #8 CI success"])).toMatchObject({ handoff: "CI 확인 · #8 success", fromLog: false });
  expect(summarizeLog("watch", ["한도 라벨 0건, CI 대기(claude-ci) 0건을 봐요 — PR 뒤 자동화 on, 자동 병합 observe"]))
    .toEqual({ facts: [], handoff: "CI 대기 없음", fromLog: false });
  expect(summarizeLog("watch", ["한도 라벨 1건, CI 대기(claude-ci) 2건을 봐요 — PR 뒤 자동화 on"]).handoff).toBe("한도 라벨 1건 · CI 대기 2건");
  expect(summarizeLog("watch", ["PR #9: CI failure — 실패 1", "PR #9: 고치기 요청을 남겼어요"]).handoff).toBe("PR #9 → 일꾼에게(CI 고치기)");
  expect(summarizeLog("watch", ["PR #9: 병합했어요"]).handoff).toBe("PR #9 병합함");
  const gated = [
    "PR #8: CI success — 검사 성공 3 · 대기 0",
    "PR #8: 관문 ✓ 리뷰 승인",
    "PR #8: 관문 ✗ 오늘 병합 한도",
    "PR #8: claude-passed 를 붙여요 — 걸린 항목이 있어 병합는 사람이 해요.",
  ];
  expect(factsOf("watch", gated)).toEqual({
    CI: "#8 success", 관문: "✓ 1 · ✗ 1", "마지막 조치": "claude-passed 를 붙여요 — 걸린 항목이 있어 병합는 사람이 해요.",
  });
  expect(summarizeLog("watch", gated).handoff).toBe("PR #8 → 사람에게(병합 결정)");
});

test("정리: 닫은 이슈를 번호로, 없으면 「정리할 것 없음」", () => {
  expect(summarizeLog("cleanup", [])).toEqual({ facts: [], handoff: "정리할 것 없음", fromLog: false });
  expect(summarizeLog("cleanup", ["issue #7: PR #8 이 병합돼 닫았어요", "PR #9: 이슈 #3 가 열려 있어 그대로 둬요"]).handoff).toBe("이슈 #7 닫음");
  const nothing = [
    "착수한 열린 이슈 1개를 봐요",
    "issue #9: 열린 PR 이 있어 그대로 둬요",
    "열린 PR 1개를 봐요",
    "PR #10: 이슈 #9 가 열려 있어 그대로 둬요",
    "정리할 것이 없어요 (이슈 1개, PR 1개 확인)",
  ];
  expect(factsOf("cleanup", nothing)).toEqual({ 닫음: "0개", "그대로 둠": "2개" });
  expect(summarizeLog("cleanup", nothing).handoff).toBe("정리할 것 없음");
});

// 작업공간 실제 로그(50767371782)에서 필요한 줄만 남겼어요
const WORKSPACE: string[] = [
  "→ Bash  cat src/cart.js; ls test tests 2>/dev/null; cat package.json",
  "⚠ 도구 오류  This Bash command contains multiple operations. The following part req…",
  "💬 Python 대신 Edit 도구로 고칠게요.",
  "→ Edit  /home/runner/work/claude-worker-sandbox/claude-worker-sandbox/src/cart…",
  "→ Bash  git add src/cart.js test/cart.test.js && git commit -q -m \"feat:장바구니가 …",
  "💬 `src/cart.js`에 `isEmpty(items)`를 추가하고 JSDoc도 달았습니다. `npm test`는 14개 모두 통과했고, 커밋은 `9ae20da …",
  "✅ 완료  (턴 8)",
  "remote: ",
  "remote: Create a pull request for 'workspace/demo' on GitHub by visiting:        ",
  "remote: ",
];

test("작업공간: 커밋 수와 Claude 가 마지막에 한 말, git 출력은 안 써요", () => {
  const summary = summarizeLog("workspace", WORKSPACE);
  expect(summary.handoff).toBe("커밋 1개 · src/cart.js에 isEmpty(items)를…");
  expect(summary.handoff.length).toBeLessThanOrEqual(40);
  expect(factsOf("workspace", WORKSPACE)).toMatchObject({ 커밋: "1개 · feat:장바구니가 …", "도구 오류": "1번" });
  expect(summarizeLog("workspace", ["→ Bash  ls", "✅ 완료  (턴 5)", "remote: "]).handoff).toBe("→ Bash  ls");
  // 초안 대화처럼 끝에 단계 머리줄만 남아도 그 줄을 결과로 쓰지 않아요
  expect(summarizeLog("workspace", ["── 2/3 처리 — Claude 가 요청을 처리해요", "→ Bash  ls", "── 3/3 정리 — 변경 버리기, 대화 기록"]).handoff).toBe("→ Bash  ls");
});

test("모르는 형식은 깨지지 않고 마지막 줄로 물러난다", () => {
  expect(summarizeLog("nope", ["→ Bash  ls", "✅ 완료  (턴 1)", "끝", ""]).handoff).toBe("끝");
  expect(summarizeLog("watch", ["알 수 없는 줄"])).toEqual({ facts: [], handoff: "알 수 없는 줄", fromLog: true });
});

test("줄 종류를 가리고 구획으로 나눈다", () => {
  const lines = logLines(WORK);
  expect(lines.map(lineKind).slice(1, 8)).toEqual([
    LineKind.GIT, LineKind.SECTION, LineKind.TOOL, LineKind.SAID, LineKind.DONE, LineKind.TOOL, LineKind.ERROR,
  ]);
  expect(lineKind(logLines(["✔ RangeError 를 던진다"])[0])).toBe(LineKind.TEST);
  expect(lineKind(logLines(["PR #8: 관문 ✓ 리뷰 승인"])[0])).toBe(LineKind.DECISION);
  expect(splitSections(lines).map((section) => [section.title, section.lines.length])).toEqual([
    ["진행", 1], ["git 출력", 1], ["계획을 세워요 · Claude 호출 1", 4], ["구현 · Claude 호출 2", 7], ["git 출력", 3], ["진행", 2],
  ]);
  expect(splitSections(logLines(TEST)).map((section) => section.title)).toEqual(["Claude 호출 1", "보고서", "테스트 출력", "git 출력", "진행"]);
});

test("긴 로그는 전체로 나눈 뒤 뒤에서 자르고, 걸친 구획에 표시를 붙인다", () => {
  const sections = splitSections(logLines(WORK));
  const last = lastSections(sections, 4);
  expect(last.map((section) => [section.title, section.lines.length])).toEqual([["git 출력 (앞부분 잘림)", 2], ["진행", 2]]);
  expect(last[0].lines[0].text).toBe(WORK[14]);
  expect(lastSections(sections, 1000)).toEqual(sections);
});

test("목록 요약은 자주 도는 역할을 뒤로 미루고 따로 센다", () => {
  const files = [{ role: "dispatch" }, { role: "cleanup" }, { role: "work" }, { role: "watch" }, { role: "dispatch" }];
  expect(summaryTargets(files, 1, 2).map((file) => file.role)).toEqual(["work", "dispatch", "cleanup"]);
});

test("일꾼: 끝에 한꺼번에 올린 커밋도 Claude 가 부른 git commit 으로 센다", () => {
  const lines: string[] = [...WORK.slice(0, 13), "→ Bash  git commit -q -m \"docs: getItemCount 개발일지 추가", ...WORK.slice(13)];
  const commit = summarizeLog("work", lines).facts.find((found) => found.label === "커밋");
  expect(commit?.value).toBe("2개 · docs: getItemCount 개발일지 추가");
});

test("주기 점검 로그가 다룬 이슈 번호를 겹치지 않게 작은 번호부터 읽고, 넘어가기만 한 이슈는 뺀다", () => {
  expect(issueNumbersOf([
    "claude 라벨이 붙은 열린 이슈 2개를 봐요",
    "issue #17: 착수해요",
    "issue #15: 건너뜀 — 이미 착수했고 사람 답이 없어요",
    "PR #16: 이슈 #15 가 열려 있어 그대로 둬요",
    "issue #7: PR #8 이 병합돼 닫았어요",
    "issue #17: 착수해요",
    "PR #16: CI success — 검사 성공 0 · 대기 0",
  ])).toEqual([7, 17]);
  expect(issueNumbersOf(["한도 라벨 0건, CI 대기(claude-ci) 0건을 봐요"])).toEqual([]);
});
